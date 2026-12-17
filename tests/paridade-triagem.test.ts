import { describe, expect, it } from "vitest";
import { triagemPessoal } from "@/lib/radar/triagem";

/**
 * Paridade entre a triagem do banco (view minhas_oportunidades) e a do TypeScript (avisos diários).
 * Casos e notas copiados do banco em produção (17/12/2026), para a conta A (base com 32 pesquisadores)
 * e a conta B (sem base). Se uma das duas fórmulas mudar sem a outra, este teste falha.
 */
const COBERTURA_A = new Map([[1, 13], [2, 6], [3, 5], [4, 2], [5, 1], [6, 2], [7, 2], [8, 11], [9, 12], [10, 12], [11, 11]]);
const CASOS: [areas: { area_id: number; termos: string[] }[], notaA: number, notaB: number][] = [
  [[{ area_id: 11, termos: ["educacao"] }], 0.415, 0.225],
  [[{ area_id: 11, termos: ["educacao", "formacao de professores"] }], 0.923, 0.5],
  [[{ area_id: 10, termos: ["iot", "IoT"] }], 0.962, 0.5],
  [[{ area_id: 1, termos: ["augmented reality"] }], 1, 0.5],
  [[{ area_id: 2, termos: ["artificial intelligence"] }], 0.731, 0.5],
  [[{ area_id: 6, termos: ["quantum"] }], 0.26, 0.225],
  [[{ area_id: 6, termos: ["quantum"] }, { area_id: 7, termos: ["networks"] }], 0.36, 0.325],
  [[{ area_id: 2, termos: ["artificial intelligence"] }, { area_id: 4, termos: ["cybersecurity"] }], 0.831, 0.6],
  [[{ area_id: 7, termos: ["networks"] }, { area_id: 10, termos: ["smart cities"] }], 1, 0.6],
  [[], 0, 0],
];

describe("paridade da triagem entre banco e TypeScript", () => {
  it.each(CASOS)("%j", (areas, notaA, notaB) => {
    expect(triagemPessoal(areas, COBERTURA_A)).toBeCloseTo(notaA, 3);
    expect(triagemPessoal(areas, new Map())).toBeCloseTo(notaB, 3);
  });
});
