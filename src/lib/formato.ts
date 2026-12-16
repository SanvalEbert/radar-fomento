export const dataBr = (iso: string | null | undefined) =>
  iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";

export const indice = (n: number | string | null | undefined) =>
  n === null || n === undefined ? "—" : Number(n).toFixed(2).replace(".", ",");

export const moeda = (n: number | null | undefined) =>
  n === null || n === undefined ? null : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const STATUS_EDITAL: Record<string, string> = {
  em_analise: "Em análise", minuta_em_preparo: "Minuta em preparo", submetido: "Submetido", descartado: "Descartado", encerrado: "Encerrado",
};

export const PAPEL: Record<string, string> = { coordenacao: "Coordenação", equipe: "Equipe", colaboracao: "Colaboração" };

export const MARCO: Record<string, string> = {
  publicacao: "Publicação", submissao: "Submissão", resultado_preliminar: "Resultado preliminar", recurso: "Recurso",
  resultado_final: "Resultado final", contratacao: "Contratação", outro: "Outro",
};
