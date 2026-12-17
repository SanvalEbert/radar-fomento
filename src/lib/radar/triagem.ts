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
 * A nota (0 a 1) cresce com a força da evidência, com quantos pesquisadores da base cobrem a área e com o número de áreas.
 * Força da evidência: termo composto ("realidade virtual") vale 2 pontos, palavra isolada ("educação") vale 1.
 * Com 2 pontos ou mais a força é 1; com uma única palavra isolada é 0,45, o que mantém a nota abaixo de 0,50.
 */
export function forcaDosTermos(termos: string[]) {
  const pontos = termos.reduce((s, t) => s + (/\s/.test(t.trim()) ? 2 : 1), 0);
  return pontos >= 2 ? 1 : 0.45;
}

export function triar(texto: string, areas: AreaComCobertura[]): ResultadoTriagem {
  const alvo = normalizarTexto(texto);
  const maxCobertura = Math.max(1, ...areas.map((a) => a.cobertura));
  const encontradas = areas.flatMap((a) => {
    const termos = [...(TERMOS_PT[a.nome] ?? []), ...a.termos_busca];
    const casados = [...new Set(termos.filter((t) => compilar([t])[0]?.test(alvo)))];
    return casados.length ? [{ area_id: a.id, termos: casados.slice(0, 4), cobertura: a.cobertura }] : [];
  });
  if (!encontradas.length) return { triagem: 0, areas: [] };
  const melhor = Math.max(...encontradas.map((a) => forcaDosTermos(a.termos) * (0.5 + 0.5 * (a.cobertura / maxCobertura))));
  const bonus = Math.min(0.2, 0.1 * (encontradas.length - 1));
  return {
    triagem: Math.round(Math.min(1, melhor + bonus) * 1000) / 1000,
    areas: encontradas.map(({ area_id, termos }) => ({ area_id, termos })),
  };
}

/**
 * Nota da chamada para uma conta: mesma regra da view minhas_oportunidades (banco), usada pela rotina de avisos.
 * cobertura = pesquisadores com nota 2 ou 3 em cada área, na base daquela conta.
 */
export function triagemPessoal(areas: { area_id: number; termos: string[] }[], cobertura: Map<number, number>): number {
  if (!areas.length) return 0;
  const max = Math.max(1, ...cobertura.values());
  const melhor = Math.max(...areas.map((a) => forcaDosTermos(a.termos) * (0.5 + 0.5 * ((cobertura.get(a.area_id) ?? 0) / max))));
  const bonus = Math.min(0.2, 0.1 * (areas.length - 1));
  return Math.round(Math.min(1, melhor + bonus) * 1000) / 1000;
}
