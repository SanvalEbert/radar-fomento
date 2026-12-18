export const ETAPAS = [
  { id: "analise", nome: "Análise de editais", ancora: "analise" },
  { id: "match", nome: "Pesquisadores candidatos", ancora: "match" },
  { id: "minuta", nome: "Minutas de submissão", ancora: "minuta" },
  { id: "cronograma", nome: "Cronograma e alertas", ancora: "cronograma" },
] as const;

export type Etapa = typeof ETAPAS[number]["id"];

export function etapaValida(valor?: string): Etapa {
  return ETAPAS.find((e) => e.id === valor)?.id ?? "analise";
}

export function destinoEtapa(etapa: Etapa, editalId?: string): string {
  return editalId ? `/editais/${encodeURIComponent(editalId)}?etapa=${etapa}` : `/editais?etapa=${etapa}`;
}
