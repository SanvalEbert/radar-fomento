import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dbFalso, type Operacao } from "./apoio/db-falso";
import { escolherAnexos } from "@/lib/editais/anexos";
import { gerarRoteiro, type Roteiro } from "@/lib/minuta/roteiro";
import { nomeDoDocx, roteiroParaDocx } from "@/lib/minuta/docx";
import { confirmarPrazo } from "@/lib/cronograma/servico";
import { montarAvisos } from "@/lib/radar/avisos";
import type { ChamarModelo, PedidoEstruturado } from "@/lib/ia/modelo";

const EDITAL = {
  titulo: "Chamada CT-HIDRO 27/2026", objetivo: "Vulnerabilidades em eventos climáticos extremos", linhas_tematicas: ["Linha 1"],
  criterios_avaliacao: [{ criterio: "Mérito", peso: 3 }], secoes_formulario: [], documentos_exigidos: ["Anexo I"], elegibilidade: [], valores: [], vigencia_meses: 36,
};

const SECOES = { secoes: [{ secao: "2. Justificativa", o_que_pedem: "Problema e relevância local", como_sera_avaliada: "Mérito, peso 3", limite: "até 2 páginas", quem_escreve: "Ana (coordenação)", perguntas_orientadoras: ["Qual município?", "Que dados existem?"], texto_inicial: "O município de [nome] enfrenta [problema].", fonte: "Anexo I, item 2" }] };
const VISAO = {
  titulo_sugerido: "[Título] para eventos extremos", o_que_o_edital_espera: "Projetos com municípios.", requisitos_eliminatorios: ["Termo de anuência do município"],
  equipe: [{ pessoa: "Ana", papel: "Coordenação", contribuicao: "Hidrologia" }], lacunas_da_equipe: ["Ciências sociais"],
  documentos: [{ documento: "Termo de Anuência Prévia", origem: "Anexo II", quem_providencia: "Prefeitura", observacao: "PDF OCR até 1 MB" }],
  orcamento: { teto: "R$ 500 mil", itens_financiaveis: ["Custeio"], vedacoes: ["Obras civis"], contrapartida: "" },
  pendencias: ["Escolher o município"], alertas: ["Anexo III não encontrado"],
};

describe("anexos do edital", () => {
  it("escolhe formulários, modelos e termos e ignora o edital, resultados e erratas", () => {
    const links = new Map([
      ["https://cnpq.br/edital27.pdf", "Chamada 27/2026"],
      ["https://cnpq.br/anexo-i.docx", "Anexo I - Modelo de Projeto"],
      ["https://cnpq.br/anexo-ii.pdf", "Anexo II - Termo de Anuência"],
      ["https://cnpq.br/anexo-ii.pdf?v=2", "Anexo II - Termo de Anuência"],
      ["https://cnpq.br/resultado.pdf", "Resultado preliminar"],
      ["https://cnpq.br/errata-anexo.pdf", "Errata do Anexo I"],
      ["https://cnpq.br/pagina", "Anexo na página"],
    ]);
    const r = escolherAnexos(links, ["https://cnpq.br/edital27.pdf"]);
    expect(r.map((a) => a.url)).toEqual(["https://cnpq.br/anexo-i.docx", "https://cnpq.br/anexo-ii.pdf"]);
    expect(r[0]!.nome).toBe("Anexo I - Modelo de Projeto.docx");
  });
});

describe("minuta-roteiro", () => {
  it("manda edital, anexos e equipe ao modelo e junta as duas partes", async () => {
    const pedidos: PedidoEstruturado[] = [];
    const chamar: ChamarModelo = async (p) => { pedidos.push(p); return { modelo: "m", dados: p.ferramenta.nome === "registrar_secoes" ? SECOES : VISAO }; };
    const r = await gerarRoteiro(EDITAL, [
      { tipo: "pdf", base64: "JVBERg==", titulo: "EDITAL - chamada.pdf" },
      { tipo: "texto", texto: "Estrutura do projeto", titulo: "ANEXO - Anexo I.docx" },
    ], [{ nome: "Ana", formacao: "Doutorado", papel_sugerido: "coordenacao", aderencia: 0.8, justificativa: ["hidrologia"] }], "alagamentos em Salvador", chamar);
    expect(pedidos).toHaveLength(2);
    expect(pedidos[0]!.anexos).toHaveLength(2);
    expect(pedidos[0]!.instrucao).toContain("Ana (Doutorado; papel sugerido: coordenacao; aderência 0.80)");
    expect(pedidos[0]!.instrucao).toContain("Anexos disponíveis: Anexo I.docx");
    expect(pedidos[0]!.instrucao).toContain("alagamentos em Salvador");
    expect(r.secoes[0]!.secao).toBe("2. Justificativa");
    expect(r.documentos[0]!.origem).toBe("Anexo II");
  });

  it("recusa gerar sem o arquivo do edital", async () => {
    await expect(gerarRoteiro(EDITAL, [], [], null, async () => ({ modelo: "m", dados: {} }))).rejects.toThrow("não está disponível");
  });

  it("gera um .docx válido com seções, documentos e plano interno", async () => {
    const buffer = await roteiroParaDocx({
      roteiro: { ...VISAO, secoes: SECOES.secoes } as Roteiro,
      edital: { titulo: "Chamada CT-HIDRO 27/2026", numero: "27/2026", agencia: "CNPq", plataforma: "Plataforma Carlos Chagas", prazo: "2027-02-01", url: "https://cnpq.br" },
      marcos: [{ nome: "Submissão", data: "2027-02-01" }],
      tarefas: [{ titulo: "Revisão técnica interna", responsavel: "Ana", data: "2027-01-18", concluida: false }],
      geradoEm: new Date("2026-12-17T12:00:00Z"),
    });
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    const pasta = mkdtempSync(join(tmpdir(), "roteiro-"));
    const arquivo = join(pasta, "r.docx");
    writeFileSync(arquivo, buffer);
    const xml = execFileSync("unzip", ["-p", arquivo, "word/document.xml"]).toString();
    for (const trecho of ["Roteiro de submissão", "3.1 Justificativa", "Qual município?", "O município de [nome] enfrenta [problema].", "Termo de Anuência Prévia", "Obras civis", "18/01/2027", "Escolher o município"]) {
      expect(xml).toContain(trecho.replace(/&/g, "&amp;"));
    }
  });

  it("dá ao arquivo um nome sem caracteres especiais", () => {
    expect(nomeDoDocx("Chamada CNPq/MCTI/FNDCT - CT-HIDRO Nº 27/2026 – Vulnerabilidades")).toBe("Roteiro de submissao - Chamada CNPq MCTI FNDCT - CT-HIDRO No 27 2026 Vulnerabilidades.docx");
  });
});

describe("prazo confirmado e plano interno", () => {
  it("refaz as tarefas abertas, mantém as concluídas e o responsável já definido", async () => {
    const { db, ops } = dbFalso((op: Operacao) => {
      if (op.tabela === "edital_tarefas" && op.acao === "select") return { data: [
        { id: "t1", titulo: "Confirmar equipe e coordenação", responsavel: "Ana", concluida: true },
        { id: "t2", titulo: "Orçamento preliminar", responsavel: "Caio", concluida: false },
      ] };
      return { data: null };
    });
    const r = await confirmarPrazo(db, "e1", "2027-02-01", "2026-12-18");
    expect(r).toEqual({ tarefas: 9, mantidas: 1 });
    expect(ops.find((o) => o.tabela === "editais")!.payload).toEqual({ prazo_confirmado: "2027-02-01" });
    expect(ops.find((o) => o.acao === "delete")!.filtros).toContainEqual(["in", "id", ["t2"]]);
    const novas = ops.find((o) => o.tabela === "edital_tarefas" && o.acao === "insert")!.payload as { titulo: string; responsavel: string | null }[];
    expect(novas.map((t) => t.titulo)).not.toContain("Confirmar equipe e coordenação");
    expect(novas.find((t) => t.titulo === "Orçamento preliminar")!.responsavel).toBe("Caio");
  });

  it("recusa data em formato errado", async () => {
    const { db } = dbFalso(() => ({ data: null }));
    await expect(confirmarPrazo(db, "e1", "01/02/2027", "2026-12-18")).rejects.toThrow("AAAA-MM-DD");
  });

  it("os avisos usam o prazo confirmado e trazem as tarefas de hoje e amanhã da própria conta", async () => {
    const { db } = dbFalso((op: Operacao) => {
      if (op.tabela === "perfis") return { data: [{ id: "ana", email: "ana@x.br", fontes_desligadas: [] }, { id: "bia", email: "bia@y.br", fontes_desligadas: [] }] };
      if (op.tabela === "editais") return { data: [
        { id: "e1", dono_id: "ana", titulo: "CT-HIDRO", prazo_submissao: "2027-02-01", prazo_confirmado: "2026-12-20", status: "em_analise" },
      ] };
      if (op.tabela === "edital_tarefas") return { data: [
        { id: "t1", dono_id: "ana", edital_id: "e1", titulo: "Revisão técnica interna", responsavel: "Ana", data: "2026-12-17" },
        { id: "t2", dono_id: "ana", edital_id: "e1", titulo: "Versão final do texto", responsavel: null, data: "2026-12-18" },
        { id: "t9", dono_id: "bia", edital_id: "e9", titulo: "Tarefa de outro edital", responsavel: null, data: "2026-12-17" },
      ] };
      return { data: [] };
    });
    const contas = await montarAvisos(db, "2026-12-17", "https://radar");
    expect(contas).toHaveLength(1);
    const ana = contas[0]!;
    expect(ana.avisos.map((a) => a.chave)).toEqual(["ana:prazo:e1:3", "ana:tarefas:2026-12-17:t1,t2"]);
    expect(ana.avisos[1]!.linhas[0]).toContain("Hoje · Revisão técnica interna (Ana) · CT-HIDRO");
    expect(ana.avisos[1]!.linhas[1]).toContain("Amanhã · Versão final do texto");
  });
});
