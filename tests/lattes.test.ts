import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { lerXmlLattes, pareceLattes } from "@/lib/lattes/arquivo";
import { LattesInvalidoError, parseLattesXml } from "@/lib/lattes/parser";

const bytes = new Uint8Array(readFileSync(new URL("./fixtures/curriculo-ficticio.xml", import.meta.url)));

describe("leitura do arquivo do Lattes", () => {
  it("decodifica ISO-8859-1 sem perder acentos", () => {
    const xml = lerXmlLattes(bytes);
    expect(xml).toContain("Gêmeos digitais para manufatura");
    expect(xml).toContain("inteligência artificial");
  });

  it("abre o .zip exportado pela Plataforma Lattes", () => {
    const zip = zipSync({ "curriculo.xml": bytes });
    expect(lerXmlLattes(zip)).toContain("Joana Exemplo da Silva");
  });

  it("recusa um .zip sem XML", () => {
    expect(() => lerXmlLattes(zipSync({ "leia.txt": strToU8("nada") }))).toThrow(/não contém/);
  });

  it("reconhece arquivos do Lattes pelo nome e conteúdo", () => {
    expect(pareceLattes("curriculo.xml", bytes)).toBe(true);
    expect(pareceLattes("outro.xml", strToU8("<?xml version='1.0'?><RSS/>"))).toBe(false);
    expect(pareceLattes("export.zip", new Uint8Array())).toBe(true);
  });
});

describe("parser do currículo", () => {
  const cv = parseLattesXml(lerXmlLattes(bytes));

  it("lê identificação, ORCID e data de atualização", () => {
    expect(cv.lattesId).toBe("1234567890123456");
    expect(cv.nome).toBe("Joana Exemplo da Silva");
    expect(cv.orcid).toBe("https://orcid.org/0000-0001-2345-678X");
    expect(cv.atualizadoEm).toBe("2026-11-15");
    expect(cv.resumo).toMatch(/realidade virtual/);
  });

  it("lê formação e áreas de atuação", () => {
    expect(cv.formacao.map((f) => f.nivel)).toEqual(["DOUTORADO", "GRADUACAO"]);
    expect(cv.formacao[0]).toMatchObject({ anoConclusao: 2018, titulo: "Ambientes imersivos para treinamento industrial" });
    expect(cv.areasAtuacao).toContain("Engenharia de Software");
  });

  it("lê cada tipo de produção com ano, veículo, DOI e palavras-chave", () => {
    const porTipo = (t: string) => cv.producoes.filter((p) => p.tipo === t);
    expect(porTipo("artigo")).toHaveLength(2);
    expect(porTipo("evento")[0]).toMatchObject({ ano: 2024, veiculo: "Symposium on Virtual and Augmented Reality", doi: null });
    const artigo = porTipo("artigo").find((a) => a.ano === 2025)!;
    expect(artigo.doi).toBe("10.1000/exemplo.1");
    expect(artigo.palavrasChave).toEqual(["inteligência artificial", "indústria 4.0"]);
    expect(porTipo("capitulo")[0]).toMatchObject({ veiculo: "Tecnologias na Educação", ano: 2022 });
    expect(porTipo("orientacao")[0]).toMatchObject({ ano: 2023 });
  });

  it("marca o papel no projeto a partir da equipe", () => {
    const projeto = cv.producoes.find((p) => p.tipo === "projeto")!;
    expect(projeto).toMatchObject({ titulo: "Gêmeos digitais para manufatura", ano: 2023, papel: "coordenador" });
  });

  it("recusa XML que não é currículo Lattes", () => {
    expect(() => parseLattesXml("<?xml version='1.0'?><RSS><item/></RSS>")).toThrow(LattesInvalidoError);
    expect(() => parseLattesXml("<CURRICULO-VITAE><DADOS-GERAIS/></CURRICULO-VITAE>")).toThrow(LattesInvalidoError);
  });
});
