import { describe, expect, it } from "vitest";
import { modoRadar, filtroDaConsulta } from "@/lib/radar/visualizacao";

const ultima = { iniciada_em: "2026-12-16T09:00:00Z", terminada_em: "2026-12-16T09:03:00Z" };

describe("visualização do Radar Diário", () => {
  it("inicia na última consulta concluída quando existe", () => {
    expect(modoRadar(undefined, ultima)).toBe("ultima");
    expect(modoRadar(undefined, null)).toBe("historico");
  });
  it("limpar a tela não consulta nem apaga oportunidades", () => {
    expect(filtroDaConsulta(modoRadar("limpa", ultima), ultima)).toEqual({ consultar: false });
  });
  it("limita a última consulta ao intervalo da coleta", () => {
    expect(filtroDaConsulta("ultima", ultima)).toEqual({ consultar: true, intervalo: ultima });
    expect(filtroDaConsulta("ultima", null)).toEqual({ consultar: false });
  });
  it("permite retornar ao histórico sem limitar a coleta", () => {
    expect(filtroDaConsulta(modoRadar("historico", ultima), ultima)).toEqual({ consultar: true, intervalo: null });
  });
});
