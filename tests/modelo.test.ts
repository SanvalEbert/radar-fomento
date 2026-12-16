import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({
  default: class { messages = { create }; },
}));

import { chamarClaude, type PedidoEstruturado } from "@/lib/ia/modelo";

const pedido: PedidoEstruturado = {
  sistema: "Leia o documento.",
  instrucao: "Extraia os requisitos.",
  anexos: [{ tipo: "texto", texto: "Exemplo", titulo: "Edital" }],
  ferramenta: { nome: "registrar_edital", descricao: "Resultado", esquema: { type: "object", properties: {} } },
  modelo: "claude-sonnet-5-5",
};

describe("integração com Claude", () => {
  beforeEach(() => {
    create.mockReset();
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-teste");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("usa seleção automática, compatível com Sonnet 5.5, mantendo ferramenta obrigatória", async () => {
    const dados = { titulo: "Chamada exemplo" };
    create.mockResolvedValue({ stop_reason: "tool_use", content: [{ type: "tool_use", name: "registrar_edital", input: dados }] });
    await expect(chamarClaude(pedido)).resolves.toEqual({ modelo: "claude-sonnet-5-5", dados });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      tool_choice: { type: "auto", disable_parallel_tool_use: true },
      messages: [expect.objectContaining({ content: expect.arrayContaining([expect.objectContaining({ text: expect.stringContaining("registrar_edital") })]) })],
    }));
  });
  it("recusa texto livre ou ferramenta diferente para não salvar análise incompleta", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "Resposta em prosa" }] });
    await expect(chamarClaude(pedido)).rejects.toThrow("dados estruturados");
    create.mockResolvedValue({ stop_reason: "tool_use", content: [{ type: "tool_use", name: "outra", input: {} }] });
    await expect(chamarClaude(pedido)).rejects.toThrow("dados estruturados");
  });
  it("recusa resposta truncada mesmo quando contém uma chamada de ferramenta", async () => {
    create.mockResolvedValue({ stop_reason: "max_tokens", content: [{ type: "tool_use", name: "registrar_edital", input: {} }] });
    await expect(chamarClaude(pedido)).rejects.toThrow("cortada por tamanho");
  });
});
