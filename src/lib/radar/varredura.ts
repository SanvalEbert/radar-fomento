export const INTERVALO_HORAS = 6;
const EM_ANDAMENTO_MIN = 10;

export type DecisaoVarredura =
  | { acao: "coletar" }
  | { acao: "recente"; iniciada_em: string; proxima_em: string }
  | { acao: "em_andamento"; iniciada_em: string };

/** Decide se a conta dispara uma nova varredura ou usa a mais recente. */
export function decidirVarredura(ultima: { iniciada_em: string; terminada_em: string | null } | null, admin: boolean, agora: Date): DecisaoVarredura {
  if (!ultima) return { acao: "coletar" };
  const minutos = (agora.getTime() - Date.parse(ultima.iniciada_em)) / 60_000;
  if (!ultima.terminada_em && minutos < EM_ANDAMENTO_MIN) return { acao: "em_andamento", iniciada_em: ultima.iniciada_em };
  if (admin || minutos >= INTERVALO_HORAS * 60) return { acao: "coletar" };
  return { acao: "recente", iniciada_em: ultima.iniciada_em, proxima_em: new Date(Date.parse(ultima.iniciada_em) + INTERVALO_HORAS * 3_600_000).toISOString() };
}
