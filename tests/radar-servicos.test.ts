import { describe, expect, it } from "vitest";
import { dbFalso, type Operacao } from "./apoio/db-falso";
import { coletarFonte, coletarTodas, areasComCobertura } from "@/lib/radar/coletar";
import { enviarAvisos, montarAvisos, type EnviarEmail } from "@/lib/radar/avisos";
import type { ChamarModelo } from "@/lib/ia/modelo";

const AREAS = [{ id: 2, nome: "Inteligência Artificial / ML", termos_busca: ["machine learning"] }];
const LISTAGEM = `<html><body><ul>
<li><a href="/chamada/ia-2027">Chamada 05/2027 – Inteligência Artificial aplicada à indústria</a> Inscrições até 30/01/2027</li>
<li><a href="/chamada/antiga">Chamada 01/2025 – encerrada</a></li>
</ul></body></html>`;

function respostaHtml(html: string, tipo = "text/html; charset=utf-8") {
  return new Response(html, { status: 200, headers: { "content-type": tipo } });
}

const modelo: ChamarModelo = async () => ({
  modelo: "rapido",
  dados: {
    chamadas: [
      { titulo: "Chamada 05/2027 – IA aplicada à indústria", url: "https://agencia.gov.br/chamada/ia-2027", situacao: "aberta", prazo: "2027-01-30", publicado_em: null, resumo: "Projetos de inteligência artificial" },
      { titulo: "Chamada 01/2025", url: "https://agencia.gov.br/chamada/antiga", situacao: "encerrada", prazo: null, publicado_em: null, resumo: null },
    ],
  },
});

function responderPadrao(conhecidas: string[] = []) {
  return (op: Operacao) => {
    if (op.tabela === "oportunidades" && op.acao === "select") return { data: conhecidas.map((url) => ({ url })) };
    if (op.tabela === "areas_competencia") return { data: AREAS };
    if (op.tabela === "pesquisador_competencias") return { data: [{ area_id: 2, score: 3 }, { area_id: 2, score: 2 }] };
    if (op.tabela === "fontes" && op.acao === "select") return { data: [{ id: 1, nome: "Agência", agencia: "AG", url: "https://agencia.gov.br/abertas", tipo: "pagina", parametros: {} }] };
    if (op.tabela === "coletas" && op.acao === "insert") return { data: { id: "c1" } };
    return { data: null };
  };
}

describe("coleta de uma fonte", () => {
  it("grava as chamadas abertas com triagem e atualiza a situação da fonte", async () => {
    const { db, ops } = dbFalso(responderPadrao());
    const areas = await areasComCobertura(db);
    expect(areas[0]!.cobertura).toBe(2);
    const r = await coletarFonte(db, { id: 1, nome: "Agência", agencia: "AG", url: "https://agencia.gov.br/abertas" }, areas, {
      buscar: async () => respostaHtml(LISTAGEM), chamar: modelo, hoje: "2026-12-16",
    });
    expect(r).toMatchObject({ status: "ok", novas: 1, atualizadas: 0 });
    const upsert = ops.find((o) => o.tabela === "oportunidades" && o.acao === "upsert")!;
    const linhas = upsert.payload as { url: string; triagem: number; agencia: string }[];
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ url: "https://agencia.gov.br/chamada/ia-2027", agencia: "AG", triagem: 1 });
    expect(upsert.filtros).toContainEqual(["opcoes", { onConflict: "url" }]);
    const fonte = ops.find((o) => o.tabela === "fontes" && o.acao === "update")!;
    expect(fonte.payload).toMatchObject({ ultimo_status: "ok", itens_ultima_coleta: 1 });
  });

  it("não envia URL repetida ao banco quando a fonte lista a mesma chamada duas vezes", async () => {
    const { db, ops } = dbFalso(responderPadrao());
    const repetido: ChamarModelo = async () => ({ modelo: "r", dados: { chamadas: [
      { titulo: "A", url: "https://agencia.gov.br/chamada/ia-2027", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
      { titulo: "A de novo", url: "https://agencia.gov.br/chamada/ia-2027", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
    ] } });
    await coletarFonte(db, { id: 1, nome: "Agência", agencia: "AG", url: "https://agencia.gov.br/abertas" }, [], { buscar: async () => respostaHtml(LISTAGEM), chamar: repetido, hoje: "2026-12-16" });
    expect((ops.find((o) => o.acao === "upsert")!.payload as unknown[]).length).toBe(1);
  });

  it("conta como atualizada a chamada que já estava no radar", async () => {
    const { db } = dbFalso(responderPadrao(["https://agencia.gov.br/chamada/ia-2027"]));
    const r = await coletarFonte(db, { id: 1, nome: "Agência", agencia: "AG", url: "https://agencia.gov.br/abertas" }, [], {
      buscar: async () => respostaHtml(LISTAGEM), chamar: modelo, hoje: "2026-12-16",
    });
    expect(r).toMatchObject({ novas: 0, atualizadas: 1 });
  });

  it("registra erro da fonte sem lançar exceção (falha de rede, HTTP 403 ou PDF no lugar da lista)", async () => {
    for (const buscar of [
      async () => { throw new Error("fetch failed"); },
      async () => new Response("proibido", { status: 403 }),
      async () => new Response(new Uint8Array([37, 80, 68, 70, 45]), { headers: { "content-type": "application/pdf" } }),
    ]) {
      const { db, ops } = dbFalso(responderPadrao());
      const r = await coletarFonte(db, { id: 1, nome: "Agência", agencia: "AG", url: "https://x.br" }, [], { buscar, chamar: modelo, hoje: "2026-12-16" });
      expect(r.status).toBe("erro");
      expect(r.mensagem.length).toBeGreaterThan(5);
      expect(ops.find((o) => o.tabela === "fontes" && o.acao === "update")!.payload).toMatchObject({ ultimo_status: "erro" });
    }
  });
});

describe("varredura de todas as fontes", () => {
  it("registra a coleta com os totais e o detalhe por fonte", async () => {
    const { db, ops } = dbFalso(responderPadrao());
    const r = await coletarTodas(db, "manual", { buscar: async () => respostaHtml(LISTAGEM), chamar: modelo, hoje: "2026-12-16" });
    expect(r).toMatchObject({ novas: 1, fontes_com_erro: 0 });
    const fim = ops.find((o) => o.tabela === "coletas" && o.acao === "update")!;
    expect(fim.payload).toMatchObject({ novas: 1, atualizadas: 0, fontes_com_erro: 0 });
    expect(fim.filtros).toContainEqual(["eq", "id", "c1"]);
  });
});

describe("avisos diários", () => {
  const responder = (jaEnviadas: string[] = [], editores = ["a@x.br"]) => (op: Operacao) => {
    if (op.tabela === "editais") return { data: [
      { id: "e1", titulo: "Edital A", prazo_submissao: "2026-12-23", status: "em_analise" },
      { id: "e2", titulo: "Edital B", prazo_submissao: "2026-12-20", status: "em_analise" },
      { id: "e3", titulo: "Edital C", prazo_submissao: "2026-12-17", status: "minuta_em_preparo" },
    ] };
    if (op.tabela === "oportunidades") return { data: [{ id: "o1", titulo: "Nova IA", agencia: "CNPq", prazo: "2027-02-01", triagem: 0.8 }] };
    if (op.tabela === "alertas_enviados" && op.acao === "select") return { data: jaEnviadas.map((chave) => ({ chave })) };
    if (op.tabela === "membros") return { data: editores.map((email) => ({ email })) };
    return { data: null };
  };

  it("avisa prazos a 7 e 1 dia, ignora 4 dias, e resume as chamadas novas", async () => {
    const { db } = dbFalso(responder());
    const avisos = await montarAvisos(db, "2026-12-16", "https://radar");
    expect(avisos.map((a) => a.chave)).toEqual(["prazo:e1:7", "prazo:e3:1", "novas:2026-12-16"]);
    expect(avisos[2]!.linhas[0]).toContain("prazo 01/02/2027");
  });

  it("envia um e-mail aos editores e não repete aviso já enviado", async () => {
    const { db, ops } = dbFalso(responder(["prazo:e1:7"]));
    const avisos = await montarAvisos(db, "2026-12-16", "https://radar");
    const enviados: Parameters<EnviarEmail>[0][] = [];
    const r = await enviarAvisos(db, avisos, async (m) => { enviados.push(m); return { enviado: true }; });
    expect(r.enviados).toBe(2);
    expect(enviados[0]!.para).toEqual(["a@x.br"]);
    const registro = ops.find((o) => o.tabela === "alertas_enviados" && o.acao === "insert")!;
    expect((registro.payload as { chave: string }[]).map((x) => x.chave)).toEqual(["prazo:e3:1", "novas:2026-12-16"]);
  });

  it("não registra como enviado quando o e-mail não está configurado", async () => {
    const { db, ops } = dbFalso(responder());
    const avisos = await montarAvisos(db, "2026-12-16", "https://radar");
    const r = await enviarAvisos(db, avisos, async () => ({ enviado: false, motivo: "E-mail não configurado" }));
    expect(r).toMatchObject({ enviados: 0, motivo: "E-mail não configurado" });
    expect(ops.some((o) => o.tabela === "alertas_enviados" && o.acao === "insert")).toBe(false);
  });
});
