import type { Buscar } from "./pagina";

/**
 * Busca pública do portal Funding & Tenders da Comissão Europeia (ERC e Horizon Europe).
 * Retorna tópicos abertos do programa-quadro 2021–2027. Não usa modelo de linguagem: os campos vêm estruturados.
 */
const API = "https://api.tech.ec.europa.eu/search-api/prod/rest/search";
const STATUS_ABERTO = "31094501";
const HORIZON_EUROPE = "43108390";

export interface ParametrosFT { prefixo?: string; excluir_prefixo?: string }

export interface TopicoFT { titulo: string; url: string; prazo: string | null; publicado_em: string | null; resumo: string | null }

function primeiro(v: unknown): string | null {
  if (Array.isArray(v)) return v.length ? String(v[0]) : null;
  return v == null ? null : String(v);
}

function dataIso(v: string | null) {
  if (!v) return null;
  const m = v.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1]! : null;
}

export function interpretarResultados(json: unknown, p: ParametrosFT, hoje: string): TopicoFT[] {
  const resultados = (json as { results?: { metadata?: Record<string, unknown>; summary?: string; content?: string }[] }).results ?? [];
  const vistos = new Set<string>();
  const saida: TopicoFT[] = [];
  for (const r of resultados) {
    const m = r.metadata ?? {};
    const id = primeiro(m.identifier) ?? primeiro(m.callIdentifier);
    if (!id) continue;
    const prog = primeiro(m.frameworkProgramme);
    if (prog && prog !== HORIZON_EUROPE) continue;
    if (p.prefixo && !id.startsWith(p.prefixo)) continue;
    if (p.excluir_prefixo && id.startsWith(p.excluir_prefixo)) continue;
    const prazos = (Array.isArray(m.deadlineDate) ? m.deadlineDate : [m.deadlineDate]).map((d) => dataIso(primeiro(d))).filter((d): d is string => !!d).sort();
    const prazo = prazos.find((d) => d >= hoje) ?? null;
    if (prazos.length && !prazo) continue;
    const url = `https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/${encodeURIComponent(id.toLowerCase())}`;
    if (vistos.has(url)) continue;
    vistos.add(url);
    const titulo = primeiro(m.title) ?? r.summary ?? id;
    saida.push({ titulo: `${id} · ${titulo}`.slice(0, 300), url, prazo, publicado_em: dataIso(primeiro(m.startDate)), resumo: (primeiro(m.callTitle) ?? r.summary ?? null)?.slice(0, 600) ?? null });
  }
  return saida;
}

export async function buscarTopicosFT(p: ParametrosFT, hoje: string, buscar: Buscar = fetch): Promise<TopicoFT[]> {
  const consulta = {
    bool: {
      must: [
        { terms: { type: ["1", "2", "8"] } },
        { terms: { status: [STATUS_ABERTO] } },
        { term: { programmePeriod: "2021 - 2027" } },
      ],
    },
  };
  const todos: TopicoFT[] = [];
  for (let pagina = 1; pagina <= 6; pagina++) {
    const corpo = new FormData();
    corpo.append("query", new Blob([JSON.stringify(consulta)], { type: "application/json" }));
    corpo.append("languages", new Blob([JSON.stringify(["en"])], { type: "application/json" }));
    const r = await buscar(`${API}?apiKey=SEDIA&text=${encodeURIComponent(p.prefixo ? p.prefixo.replace(/-$/, "") : "*")}&pageSize=100&pageNumber=${pagina}`, { method: "POST", body: corpo, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error(`Funding & Tenders respondeu ${r.status}.`);
    const json = await r.json();
    const lote = interpretarResultados(json, p, hoje);
    todos.push(...lote);
    const total = Number((json as { totalResults?: number }).totalResults ?? 0);
    if (pagina * 100 >= total) break;
  }
  return todos;
}
