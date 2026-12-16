import { describe, expect, it } from "vitest";
import { dataLattesParaIso, dividirEmTrechos, extrairLattesId, normalizarOrcid, normalizarTexto } from "@/lib/normalizar";

describe("normalização", () => {
  it("remove acentos, pontuação e espaços extras", () => {
    expect(normalizarTexto("  Márcio Renê  Brandão-Soussa ")).toBe("marcio rene brandao soussa");
    expect(normalizarTexto(null)).toBe("");
  });

  it("extrai o identificador do Lattes de links com e sem https", () => {
    expect(extrairLattesId("http://lattes.cnpq.br/6700242085425421")).toBe("6700242085425421");
    expect(extrairLattesId("https://lattes.cnpq.br/0402846079132167")).toBe("0402846079132167");
    expect(extrairLattesId("sem identificador")).toBeNull();
  });

  it("normaliza ORCID, inclusive com dígito X", () => {
    expect(normalizarOrcid("0000-0002-4213-992x")).toBe("https://orcid.org/0000-0002-4213-992X");
    expect(normalizarOrcid("https://orcid.org/0009-0002-0310-465X")).toBe("https://orcid.org/0009-0002-0310-465X");
    expect(normalizarOrcid("abc")).toBeNull();
  });

  it("converte datas do Lattes e recusa datas impossíveis", () => {
    expect(dataLattesParaIso("15112026")).toBe("2026-11-15");
    expect(dataLattesParaIso("31022026")).toBeNull();
    expect(dataLattesParaIso("2026")).toBeNull();
  });

  it("divide textos longos em trechos sem ultrapassar o limite", () => {
    const texto = Array.from({ length: 50 }, (_, i) => `Frase número ${i} sobre pesquisa aplicada.`).join(" ");
    const trechos = dividirEmTrechos(texto, 200);
    expect(trechos.length).toBeGreaterThan(5);
    expect(trechos.every((t) => t.length <= 200)).toBe(true);
    expect(trechos.join(" ")).toBe(texto);
    expect(dividirEmTrechos("   ")).toEqual([]);
  });
});
