import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create }; } }));

import { chamarClaude, type PedidoEstruturado } from "@/lib/ia/modelo";
import { EsquemaEdital, esquemaJson } from "@/lib/editais/esquema";
import { lerEdital } from "@/lib/editais/ler";
import { respostaModelo } from "./fixtures/edital-modelo";

const pedido: PedidoEstruturado = {
  sistema: "Leia o documento.",
  instrucao: "Extraia os requisitos.",
  anexos: [{ tipo: "texto", texto: "Exemplo", titulo: "Edital" }],
  ferramenta: { nome: "registrar_edital", descricao: "Resultado", esquema: esquemaJson(EsquemaEdital) },
  modelo: "claude-sonnet-5-5",
};
function responder(dados: unknown) {
  create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(dados) }] });
}

describe("integração com Claude", () => {
  beforeEach(() => { create.mockReset(); vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-teste"); });
  afterEach(() => vi.unstubAllEnvs());

  it("envia o esquema estruturado real à API, garantindo tipos de array", async () => {
    responder(respostaModelo);
    const r = await chamarClaude(pedido);
    expect(r.dados).toEqual(respostaModelo);
    const chamada = create.mock.calls[0]![0];
    expect(chamada).not.toHaveProperty("tool_choice");
    expect(chamada.output_config.format.type).toBe("json_schema");
    const schema = chamada.output_config.format.schema;
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.linhas_tematicas.type).toBe("array");
    expect(schema.properties.elegibilidade.items.additionalProperties).toBe(false);
    expect(schema.properties.cronograma.type).toBe("array");
  });

  it("lê edital realista com as listas JSON recebidas em texto (regressão CAPES/Parfor)", async () => {
    const serializado = Object.fromEntries(Object.entries(respostaModelo).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : v]));
    responder(serializado);
    const edital = await lerEdital(pedido.anexos[0]!, [{ id: 1, nome: "XR", escopo: null }, { id: 2, nome: "IA", escopo: null }], chamarClaude);
    expect(edital.linhas_tematicas).toEqual(respostaModelo.linhas_tematicas);
    expect(edital.palavras_chave).toEqual(respostaModelo.palavras_chave);
    expect(edital.prazo_submissao).toBe("2027-03-15");
  });

  it("não inventa itens quando uma lista contém texto livre", async () => {
    responder({ ...respostaModelo, elegibilidade: "Qualquer pessoa pode participar" });
    await expect(lerEdital(pedido.anexos[0]!, [], chamarClaude)).rejects.toThrow();
  });

  it("recusa texto livre, respostas truncadas e recusas", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "Resposta em prosa" }] });
    await expect(chamarClaude(pedido)).rejects.toThrow("dados estruturados");
    create.mockResolvedValue({ stop_reason: "max_tokens", content: [{ type: "text", text: "{}" }] });
    await expect(chamarClaude(pedido)).rejects.toThrow("cortada por tamanho");
    create.mockResolvedValue({ stop_reason: "refusal", content: [] });
    await expect(chamarClaude(pedido)).rejects.toThrow("não concluiu");
  });
});
