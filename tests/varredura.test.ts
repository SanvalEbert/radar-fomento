import { describe, expect, it } from "vitest";
import { decidirVarredura } from "@/lib/radar/varredura";

const agora = new Date("2026-12-18T13:00:00Z");
describe("botão Iniciar radar", () => {
  it("conta individual usa a varredura das últimas 6 horas, sem nova busca", () => {
    expect(decidirVarredura({ iniciada_em: "2026-12-18T09:00:00Z", terminada_em: "2026-12-18T09:01:00Z" }, false, agora))
      .toEqual({ acao: "recente", iniciada_em: "2026-12-18T09:00:00Z", proxima_em: "2026-12-18T15:00:00.000Z" });
  });
  it("conta individual dispara nova varredura quando a última tem 6 horas ou mais", () => {
    expect(decidirVarredura({ iniciada_em: "2026-12-18T06:59:00Z", terminada_em: "2026-12-18T07:00:00Z" }, false, agora)).toEqual({ acao: "coletar" });
    expect(decidirVarredura(null, false, agora)).toEqual({ acao: "coletar" });
  });
  it("administrador força a varredura, mas ninguém dispara outra enquanto uma está em andamento", () => {
    expect(decidirVarredura({ iniciada_em: "2026-12-18T12:00:00Z", terminada_em: "2026-12-18T12:01:00Z" }, true, agora)).toEqual({ acao: "coletar" });
    expect(decidirVarredura({ iniciada_em: "2026-12-18T12:55:00Z", terminada_em: null }, true, agora).acao).toBe("em_andamento");
    expect(decidirVarredura({ iniciada_em: "2026-12-18T12:00:00Z", terminada_em: null }, false, agora).acao).toBe("recente");
  });
});
