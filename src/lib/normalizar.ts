/** Minúsculas, sem acentos e com espaços simples. Usado para comparar nomes e títulos. */
export function normalizarTexto(texto: string | null | undefined): string {
  return (texto ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Extrai o identificador de 16 dígitos de um link ou texto do Lattes. */
export function extrairLattesId(texto: string | null | undefined): string | null {
  const m = (texto ?? "").match(/lattes\.cnpq\.br\/(\d{16})/) ?? (texto ?? "").match(/\b(\d{16})\b/);
  return m?.[1] ?? null;
}

/** Normaliza um ORCID para o formato https://orcid.org/0000-0000-0000-0000. */
export function normalizarOrcid(texto: string | null | undefined): string | null {
  const m = (texto ?? "").match(/(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i);
  return m ? `https://orcid.org/${m[1]!.toUpperCase()}` : null;
}

/** Converte data do Lattes (ddmmaaaa) para ISO (aaaa-mm-dd). */
export function dataLattesParaIso(texto: string | null | undefined): string | null {
  const m = (texto ?? "").match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!m) return null;
  const [, d, mes, a] = m;
  const data = new Date(`${a}-${mes}-${d}T00:00:00Z`);
  return Number.isNaN(data.getTime()) || data.getUTCDate() !== Number(d) ? null : `${a}-${mes}-${d}`;
}

/** Divide um texto em trechos de até `max` caracteres, quebrando em frases quando possível. */
export function dividirEmTrechos(texto: string, max = 1200): string[] {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (!limpo) return [];
  const frases = limpo.split(/(?<=[.!?;])\s+/);
  const trechos: string[] = [];
  let atual = "";
  for (const frase of frases) {
    if ((atual + " " + frase).trim().length > max && atual) {
      trechos.push(atual.trim());
      atual = "";
    }
    if (frase.length > max) {
      for (let i = 0; i < frase.length; i += max) trechos.push(frase.slice(i, i + max));
    } else {
      atual = (atual + " " + frase).trim();
    }
  }
  if (atual) trechos.push(atual);
  return trechos;
}
