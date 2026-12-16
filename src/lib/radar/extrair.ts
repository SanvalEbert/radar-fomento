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

const MESES: Record<number, string[]> = {
  1: ["janeiro", "janvier", "january", "jan"], 2: ["fevereiro", "fevrier", "february", "fev", "feb"], 3: ["marco", "mars", "march", "mar"],
  4: ["abril", "avril", "april", "abr", "apr"], 5: ["maio", "mai", "may"], 6: ["junho", "juin", "june", "jun"],
  7: ["julho", "juillet", "july", "jul"], 8: ["agosto", "aout", "august", "ago", "aug"], 9: ["setembro", "septembre", "september", "set", "sep"],
  10: ["outubro", "octobre", "october", "out", "oct"], 11: ["novembro", "novembre", "november", "nov"], 12: ["dezembro", "decembre", "december", "dez", "dec"],
};

/** A data (AAAA-MM-DD) aparece escrita no texto, em algum formato usual? Evita aceitar prazo inventado pelo modelo. */
export function dataAparece(texto: string, iso: string): boolean {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const t = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const dd = String(d).padStart(2, "0"), mm = String(m).padStart(2, "0");
  const numericas = [`${dd}/${mm}/${a}`, `${d}/${m}/${a}`, `${dd}/${m}/${a}`, `${d}/${mm}/${a}`, `${dd}.${mm}.${a}`, `${dd}-${mm}-${a}`, iso, `${dd}/${mm}/${String(a).slice(2)}`];
  if (numericas.some((x) => t.includes(x))) return true;
  return (MESES[m] ?? []).some((mes) => new RegExp(`\\b0?${d}(er|º|o)?\\s*(de\\s+)?${mes}\\.?\\s*(de\\s+)?${a}\\b`).test(t) || new RegExp(`\\b${mes}\\.?\\s+${d},?\\s+${a}\\b`).test(t));
}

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
    // Prazo que não está escrito na página é descartado (o modelo às vezes deduz ou inventa).
    if (c.prazo && !dataAparece(pagina.texto, c.prazo)) c.prazo = null;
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
