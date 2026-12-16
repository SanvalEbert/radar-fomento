import Anthropic from "@anthropic-ai/sdk";

export type Anexo =
  | { tipo: "pdf"; base64: string; titulo: string }
  | { tipo: "texto"; texto: string; titulo: string };

export interface PedidoEstruturado {
  sistema: string;
  instrucao: string;
  anexos: Anexo[];
  ferramenta: { nome: string; descricao: string; esquema: Record<string, unknown> };
  maxTokens?: number;
  /** Modelo específico para este pedido; se omitido, usa o padrão. */
  modelo?: string;
}

/** Chama o modelo e devolve o objeto que ele preencheu na ferramenta. Injetável para os testes. */
export type ChamarModelo = (pedido: PedidoEstruturado) => Promise<{ dados: unknown; modelo: string }>;

export class SemChaveDaApiError extends Error {
  constructor() {
    super("A chave da API da Anthropic não está configurada (ANTHROPIC_API_KEY na Vercel).");
  }
}

/**
 * Lê a chave da API. Espaços e quebras de linha nas pontas (comuns ao colar a chave no painel da Vercel)
 * são removidos; um caractere inválido no meio gera uma mensagem clara em vez do erro de cabeçalho HTTP.
 */
export function chaveDaApi(valor = process.env.ANTHROPIC_API_KEY): string {
  const bruto = (valor ?? "").trim();
  if (!bruto) throw new SemChaveDaApiError();
  // Se o nome da variável, aspas ou outro texto foram colados junto, aproveita só a chave (sk-ant-...).
  const chave = bruto.match(/sk-ant-[A-Za-z0-9_-]+/)?.[0] ?? bruto.replace(/^["']|["']$/g, "");
  if (!/^[\x21-\x7e]+$/.test(chave)) throw new Error("A chave da API da Anthropic (ANTHROPIC_API_KEY na Vercel) tem espaço ou caractere inválido no meio. Cole a chave de novo, sem espaços.");
  return chave;
}

export function modeloPadrao() {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

/** Modelo rápido para tarefas simples, como extrair a lista de chamadas de uma página. */
export function modeloRapido() {
  return process.env.ANTHROPIC_MODEL_RAPIDO || "claude-haiku-5-5";
}

export const chamarClaude: ChamarModelo = async (pedido) => {
  const cliente = new Anthropic({ apiKey: chaveDaApi(), maxRetries: 2, timeout: 240_000 });
  const modelo = pedido.modelo ?? modeloPadrao();
  const conteudo: Anthropic.ContentBlockParam[] = pedido.anexos.map((a) =>
    a.tipo === "pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: a.base64 }, title: a.titulo }
      : { type: "document", source: { type: "text", media_type: "text/plain", data: a.texto }, title: a.titulo },
  );
  // Modelos como Sonnet 5.5 rejeitam a seleção forçada de ferramentas.
  // A chamada automática é compatível, mas o resultado continua obrigatório
  // e é validado pelos esquemas dos agentes antes de ser usado.
  conteudo.push({ type: "text", text: `${pedido.instrucao}\n\nPara finalizar, chame a ferramenta ${pedido.ferramenta.nome} uma única vez com todos os dados extraídos. Não substitua a chamada por texto livre.` });
  const resposta = await cliente.messages.create({
    model: modelo,
    max_tokens: pedido.maxTokens ?? 12_000,
    system: pedido.sistema,
    tools: [{ name: pedido.ferramenta.nome, description: pedido.ferramenta.descricao, input_schema: pedido.ferramenta.esquema as Anthropic.Tool.InputSchema }],
    tool_choice: { type: "auto", disable_parallel_tool_use: true },
    messages: [{ role: "user", content: conteudo }],
  });
  if (resposta.stop_reason === "max_tokens") throw new Error("A resposta do modelo foi cortada por tamanho. Tente um arquivo menor.");
  const uso = resposta.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === pedido.ferramenta.nome);
  if (!uso) throw new Error("A IA não devolveu os dados estruturados esperados. Tente novamente; nenhuma análise incompleta foi salva.");
  return { dados: uso.input, modelo };
};
