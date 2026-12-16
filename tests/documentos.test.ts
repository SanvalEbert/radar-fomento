import { describe, expect, it } from "vitest";
import { extrairTexto, identificarPesquisador, tipoPorNome, type PesquisadorConhecido } from "@/lib/documentos/texto";

const pessoas: PesquisadorConhecido[] = [
  { id: "a", nome_normalizado: "ana souza", lattes_id: "1111111111111111", orcid: "https://orcid.org/0000-0001-0000-0001", email: "ana@exemplo.br" },
  { id: "b", nome_normalizado: "bruno lima", lattes_id: null, orcid: null, email: "bruno@exemplo.br" },
  { id: "c", nome_normalizado: "ana souza lima", lattes_id: null, orcid: null, email: null },
];

describe("identificação do dono de um documento", () => {
  it("prefere o identificador Lattes", () => {
    expect(identificarPesquisador("Currículo em http://lattes.cnpq.br/1111111111111111 de Bruno Lima", pessoas)).toEqual({ pesquisadorId: "a", motivo: "lattes" });
  });
  it("usa ORCID e depois e-mail", () => {
    expect(identificarPesquisador("ORCID 0000-0001-0000-0001", pessoas)).toEqual({ pesquisadorId: "a", motivo: "orcid" });
    expect(identificarPesquisador("Contato: Bruno@Exemplo.br", pessoas)).toEqual({ pesquisadorId: "b", motivo: "email" });
  });
  it("aceita o nome completo só quando há um único candidato", () => {
    expect(identificarPesquisador("Projeto coordenado por Bruno Lima.", pessoas)).toEqual({ pesquisadorId: "b", motivo: "nome" });
    const r = identificarPesquisador("Autores: Ana Souza Lima", pessoas);
    expect(r).toMatchObject({ pesquisadorId: null, motivo: "ambiguo" });
  });
  it("pede revisão quando não acha ninguém", () => {
    expect(identificarPesquisador("Documento sem autor conhecido", pessoas)).toEqual({ pesquisadorId: null, motivo: "nenhum" });
  });
});

describe("tipos de arquivo", () => {
  it("classifica pela extensão", () => {
    expect(["cv.XML", "lattes.zip", "a.pdf", "b.docx", "base.xlsx", "n.txt", "x.doc"].map(tipoPorNome)).toEqual(["lattes_xml", "lattes_xml", "pdf", "docx", "planilha", "texto", null]);
  });
  it("lê texto puro em UTF-8", async () => {
    expect(await extrairTexto("texto", new TextEncoder().encode("Pesquisa em ciência"))).toBe("Pesquisa em ciência");
  });
});
