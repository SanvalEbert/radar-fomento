import { describe, expect, it } from "vitest";
import { destinoEtapa, etapaValida } from "@/lib/jornada";

describe("jornada de oportunidades", () => {
  it("leva a etapa solicitada do edital selecionado", () => {
    expect(destinoEtapa("match", "abc")).toBe("/editais/abc?etapa=match");
    expect(destinoEtapa("cronograma", "abc")).toBe("/editais/abc?etapa=cronograma");
  });
  it("solicita a escolha de um edital quando não há contexto", () => {
    expect(destinoEtapa("minuta")).toBe("/editais?etapa=minuta");
  });
  it("usa análise como etapa padrão", () => {
    expect(etapaValida("inexistente")).toBe("analise");
    expect(etapaValida("match")).toBe("match");
  });
});
