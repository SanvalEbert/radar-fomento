import { compilar, TERMOS_PT, type Area } from "@/lib/competencias/sugerir";
import { normalizarTexto } from "@/lib/normalizar";

export interface AreaComCobertura extends Area {
  /** Quantos pesquisadores da base têm nota 2 ou 3 na área. */
  cobertura: number;
}

export interface ResultadoTriagem {
  triagem: number;
  areas: { area_id: number; termos: string[] }[];
}

/**
 * Triagem barata, sem ler o edital: procura termos de cada área da taxonomia no título e no resumo da chamada.
 * A nota (0 a 1) cresce com o número de áreas encontradas e com quantos pesquisadores da base cobrem cada área.
 */
export function triar(texto: string, areas: AreaComCobertura[]): ResultadoTriagem {
  const alvo = normalizarTexto(texto);
  const maxCobertura = Math.max(1, ...areas.map((a) => a.cobertura));
  const encontradas = areas.flatMap((a) => {
    const termos = [...(TERMOS_PT[a.nome] ?? []), ...a.termos_busca];
    const casados = [...new Set(termos.filter((t) => compilar([t])[0]?.test(alvo)))];
    return casados.length ? [{ area_id: a.id, termos: casados.slice(0, 4), cobertura: a.cobertura }] : [];
  });
  if (!encontradas.length) return { triagem: 0, areas: [] };
  const melhor = Math.max(...encontradas.map((a) => 0.5 + 0.5 * (a.cobertura / maxCobertura)));
  const bonus = Math.min(0.2, 0.1 * (encontradas.length - 1));
  return {
    triagem: Math.round(Math.min(1, melhor + bonus) * 1000) / 1000,
    areas: encontradas.map(({ area_id, termos }) => ({ area_id, termos })),
  };
}
