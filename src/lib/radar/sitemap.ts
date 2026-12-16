import { baixar, decodificarHtml, htmlParaTexto, type Buscar } from "./pagina";

/**
 * Fontes cujo índice de chamadas é montado por JavaScript, mas que publicam um sitemap (ex.: EMBRAPII).
 * Pega as chamadas modificadas recentemente, abre cada página e monta uma "listagem" em texto
 * para o mesmo extrator das páginas comuns.
 */
export interface ParametrosSitemap { sitemap: string; prefixo: string; dias?: number; maximo?: number }

export function entradasRecentes(xml: string, p: ParametrosSitemap, hoje: string) {
  const limite = new Date(Date.parse(`${hoje}T12:00:00Z`) - (p.dias ?? 150) * 86_400_000).toISOString().slice(0, 10);
  const anoAtual = Number(hoje.slice(0, 4));
  return [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)]
    .map((m) => ({ url: m[1]!.trim(), modificado: (m[2] ?? "").slice(0, 10) }))
    .filter((e) => e.url.startsWith(p.prefixo) && e.url.replace(/\/$/, "") !== p.prefixo.replace(/\/$/, ""))
    .filter((e) => !e.modificado || e.modificado >= limite)
    .filter((e) => {
      const anos = [...e.url.matchAll(/(?:^|[^0-9])(20\d\d)(?:[^0-9]|$)/g)].map((m) => Number(m[1]));
      return !anos.length || Math.max(...anos) >= anoAtual;
    })
    .sort((a, b) => b.modificado.localeCompare(a.modificado))
    .slice(0, p.maximo ?? 15);
}

export async function montarListagem(p: ParametrosSitemap, hoje: string, buscar: Buscar = fetch) {
  const mapa = await baixar(p.sitemap, buscar);
  const entradas = entradasRecentes(decodificarHtml(mapa.bytes, mapa.tipo), p, hoje);
  const partes: string[] = [];
  const links = new Map<string, string>();
  for (const e of entradas) {
    try {
      const pg = await baixar(e.url, buscar);
      const html = decodificarHtml(pg.bytes, pg.tipo);
      const t = htmlParaTexto(html, pg.urlFinal);
      const bruto = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
      const titulo = bruto.replace(/<[^>]+>/g, " ").replace(/&#8211;/g, "–").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim() || e.url.split("/").filter(Boolean).pop()!.replace(/-/g, " ");
      links.set(e.url, titulo);
      const pdfs = t.pdfs.slice(0, 3).map((x) => `PDF: ${x.texto || "documento"} [link: ${x.url}]`).join("\n");
      partes.push(`## ${titulo} [link: ${e.url}]\nAtualizada em ${e.modificado || "data não informada"}.\n${t.texto.slice(0, 1800)}\n${pdfs}`);
    } catch {
      // Página que não abre fica de fora nesta varredura.
    }
  }
  return { texto: partes.join("\n\n---\n\n"), links, pdfs: [] as { url: string; texto: string }[] };
}
