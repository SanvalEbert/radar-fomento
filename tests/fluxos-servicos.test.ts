import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dbFalso, type Operacao } from "./apoio/db-falso";
import { importarEdital, recalcularMatch } from "@/lib/editais/servico";
import { importarArquivo } from "@/lib/importacao/importar";
import { respostaModelo } from "./fixtures/edital-modelo";
import type { ChamarModelo } from "@/lib/ia/modelo";

const PDF = new TextEncoder().encode("%PDF-1.7 edital ficticio");
const AREAS = [{ id: 1, nome: "Ambientes Imersivos / XR", escopo: "VR", termos_busca: ["virtual reality"] }, { id: 2, nome: "Inteligência Artificial / ML", escopo: null, termos_busca: ["machine learning"] }];
const PESSOAS = [
  { id: "p1", nome: "Ana Doutora", instituicao: "SENAI CIMATEC", formacao: "Doutorado", confianca_perfil: "Alta", lattes_atualizado_em: "2026-10-01", areas_principais: "Realidade virtual", subcompetencias: null, metodos_tecnologias: null, dominios_aplicacao: "educação profissional", evidencias: null, resumo_lattes: null, pesquisador_competencias: [{ area_id: 1, score: 3, score_sugerido: null }, { area_id: 2, score: 2, score_sugerido: null }] },
  { id: "p2", nome: "Bruno Mestre", instituicao: "SENAI CIMATEC", formacao: "Mestrado", confianca_perfil: "Média", lattes_atualizado_em: null, areas_principais: "Redes", subcompetencias: null, metodos_tecnologias: null, dominios_aplicacao: null, evidencias: null, resumo_lattes: null, pesquisador_competencias: [{ area_id: 1, score: 0, score_sugerido: 0 }] },
];

describe("fluxo da fase 2: ler edital e calcular candidatos", () => {
  const responder = (op: Operacao) => {
    if (op.tabela === "documentos" && op.acao === "select") return { data: null };
    if (op.tabela === "documentos" && op.acao === "insert") return { data: { id: "doc1" } };
    if (op.tabela === "areas_competencia") return { data: AREAS };
    if (op.tabela === "editais" && op.acao === "insert") return { data: { id: "ed1" } };
    if (op.tabela === "editais" && op.acao === "select") return { data: { areas_relacionadas: [{ area_id: 1, peso: 3 }, { area_id: 2, peso: 2 }], palavras_chave: ["realidade virtual"], linhas_tematicas: [], elegibilidade: respostaModelo.elegibilidade } };
    if (op.tabela === "pesquisadores") return { data: PESSOAS };
    if (op.tabela === "producoes") return { data: [] };
    return { data: null };
  };

  it("grava o edital lido, com prazo e alerta do leitor no resumo, e lista só quem tem aderência", async () => {
    const { db, ops } = dbFalso(responder);
    const modelo: ChamarModelo = async () => ({ dados: respostaModelo, modelo: "teste" });
    const r = await importarEdital(db, { nome: "edital.pdf", bytes: PDF }, "eu@x.br", modelo);
    expect(r).toEqual({ editalId: "ed1", jaExistia: false });
    const edital = ops.find((o) => o.tabela === "editais" && o.acao === "insert")!.payload as Record<string, unknown>;
    expect(edital).toMatchObject({ documento_id: "doc1", prazo_submissao: "2027-03-15", modelo_leitura: "teste" });
    expect(String(edital.resumo)).toContain("Atenção: Uma proposta por proponente");
    const cand = ops.find((o) => o.tabela === "edital_candidatos" && o.acao === "upsert")!.payload as { pesquisador_id: string; papel_sugerido: string; elegivel: boolean }[];
    expect(cand.map((c) => c.pesquisador_id)).toEqual(["p1"]);
    expect(cand[0]).toMatchObject({ papel_sugerido: "coordenacao" });
  });

  it("não lê de novo um arquivo já lido", async () => {
    const { db } = dbFalso((op) => {
      if (op.tabela === "documentos" && op.acao === "select") return { data: { id: "doc1" } };
      if (op.tabela === "editais" && op.acao === "select") return { data: { id: "ed-antigo" } };
      return { data: null };
    });
    const r = await importarEdital(db, { nome: "edital.pdf", bytes: PDF }, null, async () => { throw new Error("não deveria chamar o modelo"); });
    expect(r).toEqual({ editalId: "ed-antigo", jaExistia: true });
  });

  it("recusa arquivo acima de 20 MB antes de gastar a API", async () => {
    const { db } = dbFalso(() => ({}));
    await expect(importarEdital(db, { nome: "x.pdf", bytes: new Uint8Array(20 * 1024 * 1024 + 1) }, null, async () => { throw new Error("x"); })).rejects.toThrow("20 MB");
  });

  it("recalcular remove quem saiu da lista e preserva quem continua", async () => {
    const { db, ops } = dbFalso(responder);
    expect(await recalcularMatch(db, "ed1")).toBe(1);
    const limpeza = ops.find((o) => o.tabela === "edital_candidatos" && o.acao === "delete")!;
    expect(limpeza.filtros).toContainEqual(["not", "pesquisador_id", "in", "(p1)"]);
  });
});

describe("fluxo da fase 1: importar currículo Lattes", () => {
  const xml = readFileSync(new URL("./fixtures/curriculo-ficticio.xml", import.meta.url));
  const responder = (registrado: { status: string } | null) => (op: Operacao) => {
    if (op.tabela === "documentos" && op.acao === "select") return { data: registrado ? { id: "velho", ...registrado } : null };
    if (op.tabela === "documentos" && op.acao === "insert") return { data: { id: "doc9" } };
    if (op.tabela === "pesquisadores" && op.acao === "select") return { data: op.filtros.some((f) => f[0] === "single") ? { orcid: null, lattes_id: null } : [] };
    if (op.tabela === "pesquisadores" && op.acao === "insert") return { data: { id: "novo1" } };
    if (op.tabela === "producoes") return { data: [{ id: "a" }, { id: "b" }] };
    if (op.tabela === "areas_competencia") return { data: AREAS };
    if (op.tabela === "pesquisador_competencias") return { data: [] };
    return { data: null };
  };

  it("cria o pesquisador, grava produções e notas sugeridas e registra o documento como processado", async () => {
    const { db, ops } = dbFalso(responder(null));
    const r = await importarArquivo(db, { nome: "curriculo.xml", bytes: new Uint8Array(xml) }, { enviadoPor: "eu@x.br" });
    expect(r.status).toBe("processado");
    expect(r.pesquisadorId).toBe("novo1");
    expect(r.mensagem).toContain("Pesquisador criado");
    expect(ops.some((o) => o.tabela === "pesquisador_competencias" && o.acao === "insert" && (o.payload as { origem: string }).origem === "lattes")).toBe(true);
    const fim = ops.filter((o) => o.tabela === "documentos" && o.acao === "update").at(-1)!;
    expect(fim.payload).toMatchObject({ status: "processado", pesquisador_id: "novo1" });
  });

  it("não reimporta o mesmo arquivo, mas permite reenviar um que deu erro", async () => {
    const dup = await importarArquivo(dbFalso(responder({ status: "processado" })).db, { nome: "curriculo.xml", bytes: new Uint8Array(xml) });
    expect(dup.status).toBe("duplicado");
    const { db, ops } = dbFalso(responder({ status: "erro" }));
    const de_novo = await importarArquivo(db, { nome: "curriculo.xml", bytes: new Uint8Array(xml) });
    expect(de_novo.status).toBe("processado");
    expect(ops.some((o) => o.tabela === "documentos" && o.acao === "delete")).toBe(true);
  });

  it("recusa formatos não aceitos e registra erro de XML inválido sem quebrar", async () => {
    expect((await importarArquivo(dbFalso(() => ({})).db, { nome: "foto.png", bytes: new Uint8Array(3) })).status).toBe("erro");
    const { db, ops } = dbFalso(responder(null));
    const r = await importarArquivo(db, { nome: "quebrado.xml", bytes: new TextEncoder().encode("<CURRICULO-VITAE><x></CURRICULO-VITAE>") });
    expect(r.status).toBe("erro");
    expect(ops.filter((o) => o.tabela === "documentos" && o.acao === "update").at(-1)!.payload).toMatchObject({ status: "erro" });
  });
});

describe("contas individuais: arquivos e uso", () => {
  it("guarda o edital na pasta da conta e conta a leitura", async () => {
    const { db, ops } = dbFalso((op) => {
      if (op.tabela === "documentos" && op.acao === "insert") return { data: { id: "doc1" } };
      if (op.tabela === "areas_competencia") return { data: AREAS };
      if (op.tabela === "editais" && op.acao === "insert") return { data: { id: "ed1" } };
      if (op.tabela === "editais" && op.acao === "select") return { data: { areas_relacionadas: [], palavras_chave: [], linhas_tematicas: [], elegibilidade: respostaModelo.elegibilidade } };
      if (op.tabela === "pesquisadores") return { data: [] };
      return { data: null };
    });
    await importarEdital(db, { nome: "edital.pdf", bytes: PDF }, null, async () => ({ dados: respostaModelo, modelo: "t" }));
    expect(String(ops.find((o) => o.tabela === "storage")!.payload)).toMatch(/^conta-teste\/editals\//);
    expect(ops.filter((o) => o.tabela.startsWith("rpc:")).map((o) => o.tabela)).toEqual(["rpc:verificar_cota", "rpc:registrar_uso"]);
  });

  it("não registra uso quando a leitura falha", async () => {
    const { db, ops } = dbFalso((op) => {
      if (op.tabela === "documentos" && op.acao === "insert") return { data: { id: "doc1" } };
      if (op.tabela === "areas_competencia") return { data: AREAS };
      return { data: null };
    });
    await expect(importarEdital(db, { nome: "edital.pdf", bytes: PDF }, null, async () => { throw new Error("modelo fora do ar"); })).rejects.toThrow("fora do ar");
    expect(ops.filter((o) => o.tabela.startsWith("rpc:")).map((o) => o.tabela)).toEqual(["rpc:verificar_cota"]);
  });

  it("para antes de chamar o modelo se a conta passou da cota", async () => {
    const { db } = dbFalso((op) => {
      if (op.tabela === "documentos" && op.acao === "insert") return { data: { id: "doc1" } };
      if (op.tabela === "areas_competencia") return { data: AREAS };
      if (op.tabela === "rpc:verificar_cota") return { error: { message: "Limite mensal de leituras de edital atingido (15 por mês)." } };
      return { data: null };
    });
    await expect(importarEdital(db, { nome: "edital.pdf", bytes: PDF }, null, async () => { throw new Error("não deveria chamar"); })).rejects.toThrow("Limite mensal");
  });
});
