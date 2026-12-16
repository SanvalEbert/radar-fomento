export type ModoRadar = "limpa" | "ultima" | "historico";
export type ColetaConcluida = { iniciada_em: string; terminada_em: string };

export function modoRadar(valor?: string, ultima?: ColetaConcluida | null): ModoRadar {
  if (valor === "limpa" || valor === "ultima" || valor === "historico") return valor;
  return ultima ? "ultima" : "historico";
}

/** A limpeza não realiza consultas de oportunidades nem exclui dados. */
export function filtroDaConsulta(modo: ModoRadar, ultima?: ColetaConcluida | null) {
  if (modo === "limpa" || (modo === "ultima" && !ultima)) return { consultar: false } as const;
  if (modo === "ultima" && ultima) return { consultar: true, intervalo: ultima } as const;
  return { consultar: true, intervalo: null } as const;
}

/** IDs da taxonomia são inteiros positivos; nunca interpolamos texto livre em filtros. */
export function areaRadar(valor: unknown): number | null {
  if (typeof valor !== "string" || !/^\d+$/.test(valor)) return null;
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** O PostgREST deve receber o array JSON como string, não como array SQL. */
export function filtroAreaRadar(id: number): string {
  return JSON.stringify([{ area_id: id }]);
}

export function linkRadar(modo: ModoRadar, mostrar?: string, agencia?: string, area?: number | null): string {
  const params = new URLSearchParams({ consulta: modo });
  if (mostrar) params.set("mostrar", mostrar);
  if (agencia) params.set("agencia", agencia);
  if (area) params.set("area", String(area));
  return `/radar?${params}`;
}
