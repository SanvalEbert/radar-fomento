import { z } from "zod";
import { chamarClaude, modeloRapido, type ChamarModelo } from "@/lib/ia/modelo";
import { esquemaJson } from "@/lib/editais/esquema";
import type { PaginaTexto } from "./pagina";

export const EsquemaListagem = z.object({
  chamadas: z.array(z.object({
    titulo: z.string().trim(),
    url: z.string().describe("Copie exatamente o endereço que aparece em [link: ...] junto da chamada"),
    situacao: z.enum(["aberta", "encerrada", "desconhecida"]),
    prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().describe("Fim das inscrições ou submissão, AAAA-MM-DD"),
    publicado_em: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    resumo: z.string().nullable().describe("Objetivo da chamada em até 2 frases, com as palavras da página"),
  })),
});

export interface ChamadaEncontrada {
  titulo: string;
  url: string;
  prazo: string | null;
  publicado_em: string | null;
  resumo: string | null;
}

const SISTEMA = [
  "Você lê páginas de portais de fomento à pesquisa e lista as chamadas e editais que aparecem nelas.",
  "Liste somente chamadas, editais ou seleções públicas; ignore notícias, menus, resultados e comunicados.",
  "Copie o endereço de cada chamada exatamente como aparece em [link: ...]. Se a chamada não tiver link na página, não a inclua.",
  "Não invente datas: use null quando a página não informar.",
  "Liste também as que parecem encerradas, marcando a situação; o sistema decide o que descartar. Resumo com no máximo 200 caracteres.",
].join("\n");

/**
 * Extrai as chamadas de uma página de listagem. Só aceita links que existem na página
 * e descarta as encerradas e as com prazo vencido.
 */
export async function extrairChamadas(
  pagina: PaginaTexto,
  fonte: { nome: string; agencia: string; somenteAbertas?: boolean },
  hoje: string,
  chamar: ChamarModelo = chamarClaude,
): Promise<{ chamadas: ChamadaEncontrada[]; descartadas: number; ignoradas: { titulo: string; motivo: string }[] }> {
  if (!pagina.texto.trim()) return { chamadas: [], descartadas: 0, ignoradas: [] };
  const aviso = fonte.somenteAbertas ? " Esta página reúne apenas chamadas abertas: marque situacao \"aberta\" salvo texto explícito de encerramento." : "";
  const { dados } = await chamar({
    sistema: SISTEMA,
    instrucao: `Página: ${fonte.nome} (${fonte.agencia}). Data de hoje: ${hoje}. Liste as chamadas na ferramenta registrar_chamadas.${aviso}`,
    anexos: [{ tipo: "texto", texto: pagina.texto, titulo: fonte.nome }],
    ferramenta: { nome: "registrar_chamadas", descricao: "Registra as chamadas encontradas na página", esquema: esquemaJson(EsquemaListagem) },
    modelo: modeloRapido(),
    maxTokens: 16_000,
  });
  // Um item malformado não derruba a lista inteira: cada chamada é validada à parte.
  const brutos = Array.isArray((dados as { chamadas?: unknown[] })?.chamadas) ? (dados as { chamadas: unknown[] }).chamadas : [];
  const Item = EsquemaListagem.shape.chamadas.element;
  const lista = brutos.flatMap((b) => { const r = Item.safeParse(b); return r.success && r.data.titulo.length >= 5 ? [r.data] : []; });
  const invalidos = brutos.length - lista.length;
  const vistas = new Set<string>();
  const chamadas: ChamadaEncontrada[] = [];
  const ignoradas: { titulo: string; motivo: string }[] = [];
  for (const c of lista) {
    const url = c.url.trim();
    // Em página só de abertas, a palavra do modelo não basta para descartar: só um prazo vencido.
    const motivo = !pagina.links.has(url) ? "link não encontrado na página"
      : vistas.has(url) ? "repetida"
      : c.prazo && c.prazo < hoje ? `prazo vencido (${c.prazo})`
      : c.situacao === "encerrada" && !fonte.somenteAbertas ? "marcada como encerrada"
      : null;
    if (motivo) { ignoradas.push({ titulo: c.titulo.slice(0, 160), motivo }); continue; }
    vistas.add(url);
    chamadas.push({ titulo: c.titulo, url, prazo: c.prazo, publicado_em: c.publicado_em, resumo: c.resumo });
  }
  if (invalidos) ignoradas.push({ titulo: `${invalidos} item(ns)`, motivo: "resposta do modelo incompleta" });
  return { chamadas, descartadas: lista.length - chamadas.length + invalidos, ignoradas };
}
