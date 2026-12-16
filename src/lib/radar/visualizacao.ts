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
