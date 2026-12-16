import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";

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

/** Chama o modelo e devolve o objeto estruturado descrito pelo esquema. Injetável para os testes. */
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
  // Saídas estruturadas restringem os tipos já na API. O helper adapta as
  // restrições não suportadas; os agentes mantêm a validação Zod original.
  const formato = jsonSchemaOutputFormat({ ...pedido.ferramenta.esquema, type: "object" });
  conteudo.push({ type: "text", text: `${pedido.instrucao}\n\nRetorne os dados de ${pedido.ferramenta.nome} no esquema JSON fornecido. Use listas JSON reais (inclusive [] para listas vazias), nunca texto no lugar de listas.` });
  const resposta = await cliente.messages.create({
    model: modelo,
    max_tokens: pedido.maxTokens ?? 12_000,
    system: pedido.sistema,
    output_config: { format: { type: formato.type, schema: formato.schema } },
    messages: [{ role: "user", content: conteudo }],
  });
  if (resposta.stop_reason === "max_tokens") throw new Error("A resposta do modelo foi cortada por tamanho. Tente um arquivo menor.");
  if (resposta.stop_reason !== "end_turn") throw new Error("A IA não concluiu a análise. Tente novamente.");
  const texto = resposta.content.flatMap((b) => b.type === "text" ? [b.text] : []).join("");
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
    if (dados === null || typeof dados !== "object" || Array.isArray(dados)) throw new Error("Objeto esperado");
  } catch {
    throw new Error("A IA não devolveu os dados estruturados esperados. Tente novamente.");
  }
  return { dados: normalizarListas(dados, pedido.ferramenta.esquema), modelo };
};

/** Recupera apenas listas JSON que chegaram serializadas como texto.
 * Nunca transforma texto livre em itens nem remove entradas inválidas.
 * O esquema Zod do agente valida o resultado final.
 */
export function normalizarListas(valor: unknown, esquema: Record<string, unknown>): unknown {
  if (esquema.type === "array") {
    let lista = valor;
    if (typeof lista === "string") {
      try { const parsed: unknown = JSON.parse(lista); if (Array.isArray(parsed)) lista = parsed; } catch { /* Zod recusará texto livre. */ }
    }
    if (Array.isArray(lista) && esquema.items && typeof esquema.items === "object") {
      return lista.map((item) => normalizarListas(item, esquema.items as Record<string, unknown>));
    }
    return lista;
  }
  if (esquema.type === "object" && valor !== null && typeof valor === "object" && !Array.isArray(valor)) {
    const propriedades = (esquema.properties ?? {}) as Record<string, Record<string, unknown>>;
    return Object.fromEntries(Object.entries(valor).map(([chave, item]) => [
      chave, propriedades[chave] ? normalizarListas(item, propriedades[chave]) : item,
    ]));
  }
  return valor;
}
