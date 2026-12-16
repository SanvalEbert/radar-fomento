import type { Buscar } from "./pagina";

/**
 * Dados públicos de chamadas da FINEP (o site /oportunidades é montado por JavaScript a partir desta API).
 * Lista as chamadas com situação "aberta", descartando as de prazo vencido; sem prazo = fluxo contínuo.
 */
const API = "https://www.finep.gov.br/o/c/chamadapublicas";
const PAGINA_CHAMADA = "https://www.finep.gov.br/e/chamada-publica/222684/";

interface ItemFinep {
  id: number; titulo?: string; prazoProposto?: string | null; dataDePublicacao?: string | null; descricaoRawText?: string | null;
  publicoAlvo?: { key: string; name: string }[]; tipoDeOportunidade?: { key: string; name: string } | null;
}

export interface ChamadaFinep { titulo: string; url: string; prazo: string | null; publicado_em: string | null; resumo: string | null }

const data = (v?: string | null) => (v ? v.slice(0, 10) : null);

export function interpretarFinep(itens: ItemFinep[], hoje: string): ChamadaFinep[] {
  const saida: ChamadaFinep[] = [];
  for (const i of itens) {
    const prazo = data(i.prazoProposto);
    if (prazo && prazo < hoje) continue;
    const publico = (i.publicoAlvo ?? []).map((p) => p.name).filter(Boolean);
    const soEmpresas = publico.length > 0 && !(i.publicoAlvo ?? []).some((p) => ["ict", "cooperativa"].includes(p.key));
    const partes = [
      publico.length ? `Público: ${[...new Set(publico.map((p) => (/empresa/i.test(p) ? "empresas" : p)))].join(", ")}${soEmpresas ? " (ICT só como parceira)" : ""}.` : "",
      prazo ? "" : "Sem prazo informado (fluxo contínuo ou a confirmar).",
      (i.descricaoRawText ?? "").replace(/\s+/g, " ").trim().slice(0, 400),
    ];
    saida.push({
      titulo: (i.titulo ?? `Chamada FINEP ${i.id}`).trim().slice(0, 300),
      url: `${PAGINA_CHAMADA}${i.id}`,
      prazo,
      publicado_em: data(i.dataDePublicacao),
      resumo: partes.filter(Boolean).join(" ").slice(0, 600) || null,
    });
  }
  return saida;
}

export async function buscarFinep(hoje: string, buscar: Buscar = fetch): Promise<ChamadaFinep[]> {
  const filtro = encodeURIComponent("situacao eq 'aberta'");
  const r = await buscar(`${API}?filter=${filtro}&pageSize=200&sort=dataDePublicacao:desc`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`A API da FINEP respondeu ${r.status}.`);
  const json = (await r.json()) as { items?: ItemFinep[] };
  return interpretarFinep(json.items ?? [], hoje);
}
