import { describe, expect, it } from "vitest";
import { agenciaPap, chaveTitulo, interpretarPap, buscarPap } from "@/lib/radar/pap";

const itens = [
  { fonte: "cnpq", agencia_nome: "CNPq", esfera: "Federal", titulo: "Chamada CNPq nº 99/2099 – Exemplo", url: "https://www.gov.br/cnpq/chamada-99", data_fim: "2099-02-01", status_radar: "aberto", prazo_tipo: "prazo", publico: "Pesquisadores doutores", descricao: "Texto  do   edital." },
  { fonte: "fapemig", agencia_nome: "FAPEMIG", esfera: "Estadual (MG)", titulo: "Programa de exemplo", url: "https://fapemig.br/x", data_fim: null, status_radar: "aberto", prazo_tipo: "continuo" },
  { fonte: "fapesp", agencia_nome: "FAPESP", titulo: "Vencida", url: "https://fapesp.br/1", data_fim: "2020-01-01", status_radar: "aberto" },
  { fonte: "capes", agencia_nome: "CAPES", titulo: "Sem link", url: "", status_radar: "aberto" },
  { fonte: "finep", agencia_nome: "FINEP", titulo: "Encerrada", url: "https://finep.gov.br/2", status_radar: "encerrado" },
];

describe("fonte PAP/MCTI", () => {
  it("mantém só chamadas abertas, com link e prazo não vencido", () => {
    const r = interpretarPap(itens, "2026-12-21");
    expect(r.map((c) => c.url)).toEqual(["https://www.gov.br/cnpq/chamada-99", "https://fapemig.br/x"]);
    expect(r[0]).toMatchObject({ agencia: "CNPq", prazo: "2099-02-01" });
    expect(r[0]?.resumo).toContain("Origem: PAP/MCTI.");
    expect(r[0]?.resumo).toContain("Texto do edital.");
    expect(r[1]).toMatchObject({ agencia: "FAPEMIG", prazo: null, titulo: "FAPEMIG · Programa de exemplo" });
    expect(r[1]?.resumo).toContain("Fluxo contínuo.");
  });

  it("usa o nome da agência informado pelo PAP quando não há coletor próprio", () => {
    expect(agenciaPap("fapesb", "Fapesb")).toBe("FAPESB");
    expect(agenciaPap("faperj", "FAPERJ")).toBe("FAPERJ");
    expect(agenciaPap("araucaria", "Fundação Araucária")).toBe("Fundação Araucária");
    expect(agenciaPap("fapeam", null)).toBe("FAPEAM");
  });

  it("compara títulos sem acento, caixa e pontuação", () => {
    expect(chaveTitulo("Chamada CNPq Nº 33/2026 – Ciência")).toBe(chaveTitulo("chamada cnpq n 33 2026 ciencia"));
  });

  it("acusa resposta com erro", async () => {
    const falha = async () => new Response("x", { status: 503 });
    await expect(buscarPap("2026-12-21", falha)).rejects.toThrow("503");
    const ok = async () => new Response(JSON.stringify(itens), { status: 200 });
    expect(await buscarPap("2026-12-21", ok)).toHaveLength(2);
  });
});
