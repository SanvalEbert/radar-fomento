export interface Marco { nome: string; data: string | null; data_fim?: string | null; tipo: string }

export interface Alerta { marco: string; tipo: string; data: string; diasRestantes: number; urgente: boolean }

const AVISOS_SUBMISSAO = [7, 3, 1];

/** Próximos marcos com quantos dias faltam. Submissão é urgente a partir de 7 dias; os demais, a partir de 3. */
export function proximosAlertas(cronograma: Marco[], hoje = new Date()): Alerta[] {
  const base = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return cronograma
    .map((m) => ({ m, data: m.tipo === "submissao" ? m.data_fim ?? m.data : m.data }))
    .filter((x): x is { m: Marco; data: string } => !!x.data)
    .map(({ m, data }) => {
      const [a, mes, d] = data.split("-").map(Number) as [number, number, number];
      const dias = Math.round((Date.UTC(a, mes - 1, d) - base) / 86_400_000);
      return { marco: m.nome, tipo: m.tipo, data, diasRestantes: dias, urgente: dias >= 0 && dias <= (m.tipo === "submissao" ? AVISOS_SUBMISSAO[0]! : 3) };
    })
    .filter((x) => x.diasRestantes >= 0)
    .sort((a, b) => a.diasRestantes - b.diasRestantes);
}

/** Datas em que o sistema deve avisar sobre a submissão (7, 3 e 1 dia antes). */
export function datasDeAviso(prazo: string): string[] {
  const [a, m, d] = prazo.split("-").map(Number) as [number, number, number];
  return AVISOS_SUBMISSAO.map((n) => new Date(Date.UTC(a, m - 1, d - n)).toISOString().slice(0, 10));
}
