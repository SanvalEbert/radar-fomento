import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbFalso, type Operacao } from "./apoio/db-falso";

const importarEdital = vi.fn();
vi.mock("@/lib/editais/servico", () => ({ importarEdital: (...a: unknown[]) => importarEdital(...a), analisarRegrasEquipe: async () => null, analisarProdutos: async () => null }));
const { lerOportunidade } = await import("@/lib/radar/selecionar");

const PDF = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]);
const responder = (op: Operacao) => op.tabela === "oportunidades" && op.acao === "select"
  ? { data: { id: "o1", url: "https://ag.br/chamada", titulo: "Chamada X", edital_id: null } }
  : { data: null };

beforeEach(() => { importarEdital.mockReset(); importarEdital.mockResolvedValue({ editalId: "ed1" }); });

describe("ler o edital de uma oportunidade", () => {
  it("segue o link do PDF do edital na página da chamada e marca a oportunidade como lida", async () => {
    const { db, ops } = dbFalso(responder);
    const pedidos: string[] = [];
    const buscar = async (url: string) => {
      pedidos.push(url);
      if (url.endsWith(".pdf")) return new Response(PDF, { headers: { "content-type": "application/pdf" } });
      return new Response(`<a href="/anexo-I.pdf">Anexo I</a><a href="/edital-05-2027.pdf">Edital da Chamada 05/2027</a>`, { headers: { "content-type": "text/html" } });
    };
    expect(await lerOportunidade(db, "o1", "eu@x.br", { buscar })).toBe("ed1");
    expect(pedidos).toEqual(["https://ag.br/chamada", "https://ag.br/edital-05-2027.pdf"]);
    expect(importarEdital.mock.calls[0]![1]).toMatchObject({ nome: "edital-05-2027.pdf" });
    const updates = ops.filter((o) => o.acao === "update").map((o) => [o.tabela, o.payload]);
    expect(updates).toContainEqual(["editais", { url_fonte: "https://ag.br/chamada" }]);
    // A situação fica no radar da conta (oportunidade_usuario); a chamada comum não é alterada.
    expect(ops.some((o) => o.tabela === "oportunidades" && o.acao !== "select")).toBe(false);
    const minhas = ops.filter((o) => o.tabela === "oportunidade_usuario" && o.acao === "upsert").map((o) => o.payload);
    expect(minhas.at(-1)).toMatchObject({ oportunidade_id: "o1", status: "lida", edital_id: "ed1" });
  });

  it("usa o texto da página quando não há PDF", async () => {
    const { db } = dbFalso(responder);
    await lerOportunidade(db, "o1", null, { buscar: async () => new Response("<p>Objetivo: apoiar projetos de IA. Prazo 30/01/2027.</p>", { headers: { "content-type": "text/html" } }) });
    const arquivo = importarEdital.mock.calls[0]![1] as { nome: string; bytes: Uint8Array };
    expect(arquivo.nome).toBe("pagina-da-chamada.txt");
    expect(new TextDecoder().decode(arquivo.bytes)).toContain("apoiar projetos de IA");
  });

  it("devolve a oportunidade para 'nova' com a orientação de envio manual quando a leitura falha", async () => {
    importarEdital.mockRejectedValue(new Error("Sem chave da API."));
    const { db, ops } = dbFalso(responder);
    await expect(lerOportunidade(db, "o1", null, { buscar: async () => new Response(PDF, { headers: { "content-type": "application/pdf" } }) })).rejects.toThrow("Sem chave");
    const ultima = ops.filter((o) => o.tabela === "oportunidade_usuario" && o.acao === "upsert").at(-1)!;
    expect(ultima.payload).toMatchObject({ status: "nova" });
    expect(String((ultima.payload as { mensagem: string }).mensagem)).toContain("Envie o PDF manualmente");
  });
});
