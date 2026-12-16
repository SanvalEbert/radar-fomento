/** Troca {campo} pelo valor correspondente da resposta da API, codificado para URL. */
export function preencherDestino(modelo: string, valores: Record<string, unknown>): string {
  return modelo.replace(/\{(\w+)\}/g, (_, campo: string) => {
    const v = valores[campo];
    if (v === undefined || v === null || v === "") throw new Error(`A resposta não trouxe ${campo}.`);
    return encodeURIComponent(String(v));
  });
}
