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
    const linhas = upsert.payload as { url: string; agencia: string; areas_triagem: { area_id: number }[]; triagem?: number }[];
    expect(linhas).toHaveLength(1);
    // A chamada é comum a todas as contas: grava as áreas encontradas; a nota é calculada por conta (view minhas_oportunidades).
    expect(linhas[0]).toMatchObject({ url: "https://agencia.gov.br/chamada/ia-2027", agencia: "AG", areas_triagem: [{ area_id: 2 }] });
    expect(linhas[0]!.triagem).toBeUndefined();
    expect(upsert.filtros).toContainEqual(["opcoes", { onConflict: "url" }]);
    const fonte = ops.find((o) => o.tabela === "fontes" && o.acao === "update")!;
    expect(fonte.payload).toMatchObject({ ultimo_status: "ok", itens_ultima_coleta: 1 });
  });

  it("não envia URL repetida ao banco quando o portal europeu repete a chamada entre páginas", async () => {
    const { db, ops } = dbFalso(responderPadrao());
    const pagina = { totalResults: 150, results: [{ metadata: { identifier: ["HORIZON-CL4-2027-01"], title: ["IA"], deadlineDate: ["2027-03-02T17:00:00.000+0100"], frameworkProgramme: ["43108390"] } }] };
    const buscar = async () => new Response(JSON.stringify(pagina), { headers: { "content-type": "application/json" } });
    const r = await coletarFonte(db, { id: 9, nome: "HE", agencia: "Horizon Europe", url: "https://ec.europa.eu", tipo: "ft_api", parametros: { excluir_prefixo: "ERC-" } }, [], { buscar, hoje: "2026-12-16" });
    expect(r.status).toBe("ok");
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

describe("avisos diários por conta", () => {
  const responder = (jaEnviadas: string[] = []) => (op: Operacao) => {
    if (op.tabela === "perfis") return { data: [
      { id: "ana", email: "ana@x.br", fontes_desligadas: [] },
      { id: "bia", email: "bia@y.br", fontes_desligadas: [3] },
    ] };
    if (op.tabela === "editais") return { data: [
      { id: "e1", dono_id: "ana", titulo: "Edital A", prazo_submissao: "2026-12-23", status: "em_analise" },
      { id: "e2", dono_id: "ana", titulo: "Edital B", prazo_submissao: "2026-12-20", status: "em_analise" },
      { id: "e3", dono_id: "bia", titulo: "Edital C", prazo_submissao: "2026-12-17", status: "minuta_em_preparo" },
    ] };
    if (op.tabela === "oportunidades") return { data: [
      { id: "o1", fonte_id: 3, titulo: "Realidade virtual na indústria", agencia: "CNPq", prazo: "2027-02-01", areas_triagem: [{ area_id: 1, termos: ["realidade virtual"] }] },
      { id: "o2", fonte_id: 4, titulo: "Chamada genérica", agencia: "FINEP", prazo: null, areas_triagem: [{ area_id: 2, termos: ["dados"] }] },
    ] };
    if (op.tabela === "pesquisador_competencias") return { data: [
      { dono_id: "ana", area_id: 1, pesquisador_id: "p1" }, { dono_id: "ana", area_id: 1, pesquisador_id: "p2" },
      { dono_id: "bia", area_id: 1, pesquisador_id: "p9" },
    ] };
    if (op.tabela === "oportunidade_usuario") return { data: [] };
    if (op.tabela === "alertas_enviados" && op.acao === "select") return { data: jaEnviadas.map((chave) => ({ chave })) };
    return { data: null };
  };

  it("cada conta recebe só os prazos dos seus editais e as chamadas das fontes que segue", async () => {
    const { db } = dbFalso(responder());
    const contas = await montarAvisos(db, "2026-12-16", "https://radar");
    const ana = contas.find((c) => c.donoId === "ana")!;
    const bia = contas.find((c) => c.donoId === "bia")!;
    expect(ana.avisos.map((a) => a.chave)).toEqual(["ana:prazo:e1:7", "ana:novas:2026-12-16"]);
    expect(ana.avisos[1]!.linhas[0]).toContain("prazo 01/02/2027");
    // Bia desligou a fonte 3: não recebe a chamada o1; recebe o prazo do próprio edital.
    expect(bia.avisos.map((a) => a.chave)).toEqual(["bia:prazo:e3:1"]);
  });

  it("envia um e-mail por conta, para o e-mail da própria conta, sem repetir aviso", async () => {
    const { db, ops } = dbFalso(responder(["ana:prazo:e1:7"]));
    const contas = await montarAvisos(db, "2026-12-16", "https://radar");
    const enviados: Parameters<EnviarEmail>[0][] = [];
    const r = await enviarAvisos(db, contas, async (m) => { enviados.push(m); return { enviado: true }; });
    expect(enviados.map((e) => e.para)).toEqual([["ana@x.br"], ["bia@y.br"]]);
    expect(enviados[0]!.texto).not.toContain("Edital C");
    expect(r).toMatchObject({ enviados: 2, contas: 2 });
    const registros = ops.filter((o) => o.tabela === "alertas_enviados" && o.acao === "insert").flatMap((o) => o.payload as { chave: string; dono_id: string }[]);
    expect(registros.map((x) => [x.dono_id, x.chave])).toEqual([["ana", "ana:novas:2026-12-16"], ["bia", "bia:prazo:e3:1"]]);
  });

  it("não registra como enviado quando o e-mail não está configurado", async () => {
    const { db, ops } = dbFalso(responder());
    const contas = await montarAvisos(db, "2026-12-16", "https://radar");
    const r = await enviarAvisos(db, contas, async () => ({ enviado: false, motivo: "E-mail não configurado" }));
    expect(r).toMatchObject({ enviados: 0, motivo: "E-mail não configurado" });
    expect(ops.some((o) => o.tabela === "alertas_enviados" && o.acao === "insert")).toBe(false);
  });
});
