import { describe, expect, it } from "vitest";
import { planejar, divergenciaDePrazo, MODELO } from "@/lib/cronograma/planejar";
import { gerarIcs } from "@/lib/cronograma/ics";

describe("plano interno de trás para frente", () => {
  it("com tempo suficiente, segue o modelo a partir do prazo", () => {
    const p = planejar("2027-02-01", "2026-12-18");
    expect(p).toHaveLength(MODELO.length);
    expect(p[0]).toMatchObject({ titulo: "Confirmar equipe e coordenação", data: "2027-01-02" });
    expect(p.at(-1)).toMatchObject({ titulo: "Submissão (margem de 2 dias)", data: "2027-01-30" });
  });

  it("com pouco tempo, comprime sem datas no passado e mantém a ordem", () => {
    const p = planejar("2026-12-28", "2026-12-18");
    expect(p[0]!.data >= "2026-12-18").toBe(true);
    for (let i = 1; i < p.length; i++) expect(p[i]!.data >= p[i - 1]!.data).toBe(true);
    expect(p.at(-1)!.data <= "2026-12-28").toBe(true);
  });

  it("prazo de hoje vira tudo para hoje; prazo vencido é recusado", () => {
    expect(new Set(planejar("2026-12-18", "2026-12-18").map((t) => t.data))).toEqual(new Set(["2026-12-18"]));
    expect(() => planejar("2026-12-01", "2026-12-18")).toThrow("já passou");
  });

  it("aponta divergência entre o prazo do edital e o da página da agência", () => {
    expect(divergenciaDePrazo("2026-12-08", "2027-01-15")).toContain("38 dias de diferença");
    expect(divergenciaDePrazo("2027-02-01", "2027-02-01")).toBeNull();
    expect(divergenciaDePrazo(null, "2027-02-01")).toBeNull();
  });
});

describe("agenda .ics", () => {
  const ics = gerarIcs("CT-HIDRO 27/2026", [
    { id: "t1", titulo: "Revisão técnica; interna, parte 1", data: "2027-01-18", descricao: "Leitura cruzada\ncontra os critérios" },
  ], new Date("2026-12-18T10:00:00Z"));

  it("gera evento de dia inteiro com fim no dia seguinte e lembrete", () => {
    expect(ics).toContain("DTSTART;VALUE=DATE:20270118\r\nDTEND;VALUE=DATE:20270119");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
  });

  it("escapa vírgula, ponto e vírgula e quebra de linha, e dobra linhas longas", () => {
    expect(ics).toContain("SUMMARY:Revisão técnica\\; interna\\, parte 1");
    expect(ics).toContain("Leitura cruzada\\ncontra os critérios");
    for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});
