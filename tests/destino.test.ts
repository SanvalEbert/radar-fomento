import { describe, expect, it } from "vitest";
import { preencherDestino } from "@/lib/destino";

describe("destino após envio", () => {
  it("troca os campos pelo que a API devolveu", () => {
    expect(preencherDestino("/editais/{editalId}", { editalId: "abc-1" })).toBe("/editais/abc-1");
    expect(preencherDestino("/editais/x/minuta/{minutaId}", { minutaId: "m/2" })).toBe("/editais/x/minuta/m%2F2");
  });
  it("falha quando o campo não veio", () => {
    expect(() => preencherDestino("/editais/{editalId}", {})).toThrow(/editalId/);
  });
});
