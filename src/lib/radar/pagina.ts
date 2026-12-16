const LIMITE_TEXTO = 60_000;

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ordm: "º", ordf: "ª", ndash: "–", mdash: "—" };

function decodificar(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTIDADES[n.toLowerCase()] ?? m);
}

function absoluta(href: string, base: string): string | null {
  try {
    const u = new URL(decodificar(href.trim()), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface PaginaTexto {
  texto: string;
  links: Map<string, string>;
  pdfs: { url: string; texto: string }[];
}

/**
 * Converte HTML em texto legível mantendo os links como "texto [link: URL]",
 * para o modelo poder citar o endereço de cada chamada. Guarda também todos os links da página,
 * usados depois para recusar qualquer URL que o modelo não tenha tirado da própria página.
 */
export function htmlParaTexto(html: string, base: string): PaginaTexto {
  const links = new Map<string, string>();
  const pdfs: PaginaTexto["pdfs"] = [];
  let corpo = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|head|header|footer|nav)\b[\s\S]*?<\/\1>/gi, " ");
  corpo = corpo.replace(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, dentro: string) => {
    const url = absoluta(href, base);
    const texto = decodificar(dentro.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!url) return ` ${texto} `;
    links.set(url, texto);
    if (/\.pdf(\?|#|$)/i.test(url)) pdfs.push({ url, texto });
    return texto ? ` ${texto} [link: ${url}] ` : " ";
  });
  const texto = decodificar(
    corpo
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d|\/td)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, LIMITE_TEXTO);
  return { texto, links, pdfs };
}

export type Buscar = (url: string, init?: RequestInit) => Promise<Response>;

export async function baixar(url: string, buscar: Buscar = fetch, tentativas = 2): Promise<{ tipo: string; bytes: Uint8Array; urlFinal: string }> {
  let ultimoErro: Error = new Error("falha desconhecida");
  for (let t = 1; t <= tentativas; t++) {
    const controle = new AbortController();
    const tempo = setTimeout(() => controle.abort(), 30_000);
    try {
      const r = await buscar(url, {
        signal: controle.signal,
        redirect: "follow",
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; RadarDeFomento/1.0; Universidade SENAI CIMATEC; leitura de chamadas publicas)",
          accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5",
          "accept-language": "pt-BR,pt;q=0.9,en;q=0.6",
        },
      });
      if (!r.ok) {
        // 4xx não melhora tentando de novo; 5xx pode ser instabilidade momentânea.
        ultimoErro = new Error(`O portal respondeu ${r.status}.`);
        if (r.status < 500) throw ultimoErro;
        continue;
      }
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.byteLength > 25 * 1024 * 1024) throw new Error("Arquivo acima de 25 MB.");
      return { tipo: r.headers.get("content-type") ?? "", bytes, urlFinal: r.url || url };
    } catch (e) {
      const erro = e as Error & { cause?: { code?: string; message?: string } };
      if (erro.name === "AbortError") ultimoErro = new Error("O portal não respondeu em 30 segundos.");
      else if (erro.message.startsWith("O portal respondeu 4") || erro.message.startsWith("Arquivo acima")) throw erro;
      else ultimoErro = new Error(`Falha de rede ao abrir o portal${erro.cause?.code ? ` (${erro.cause.code})` : erro.cause?.message ? ` (${erro.cause.message})` : ""}.`);
    } finally {
      clearTimeout(tempo);
    }
    if (t < tentativas) await new Promise((ok) => setTimeout(ok, 1500));
  }
  throw ultimoErro;
}

export function ehPdf(tipo: string, bytes: Uint8Array) {
  return tipo.includes("pdf") || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46);
}

export function decodificarHtml(bytes: Uint8Array, tipo: string): string {
  const charset = tipo.match(/charset=([\w-]+)/i)?.[1]?.toLowerCase() ?? new TextDecoder("ascii").decode(bytes.slice(0, 2000)).match(/charset=["']?([\w-]+)/i)?.[1]?.toLowerCase();
  const latin = charset && ["iso-8859-1", "latin1", "windows-1252"].includes(charset);
  return new TextDecoder(latin ? "windows-1252" : "utf-8").decode(bytes);
}
