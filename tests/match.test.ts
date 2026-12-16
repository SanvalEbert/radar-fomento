import { describe, expect, it } from "vitest";
import { calcularMatch, FATOR_SUGERIDA, type EditalParaMatch, type PesquisadorParaMatch } from "@/lib/match/calcular";

const edital: EditalParaMatch = {
  areas_relacionadas: [{ area_id: 1, peso: 3 }, { area_id: 2, peso: 1 }],
  palavras_chave: ["realidade virtual", "treinamento industrial"],
  linhas_tematicas: [],
  elegibilidade: [
    { descricao: "Coordenador doutor", tipo: "titulacao", obrigatorio: true, valor: "doutorado" },
    { descricao: "Vínculo", tipo: "vinculo", obrigatorio: true, valor: null },
    { descricao: "Lattes atualizado", tipo: "lattes", obrigatorio: true, valor: null },
  ],
};
const nomes = new Map([[1, "Ambientes Imersivos / XR"], [2, "Inteligência Artificial / ML"]]);
const hoje = new Date(2026, 11, 16);

function pessoa(id: string, extra: Partial<PesquisadorParaMatch>): PesquisadorParaMatch {
  return { id, nome: id, instituicao: "Universidade SENAI CIMATEC", formacao: "Doutorado em Modelagem", confianca_perfil: "Alta", lattes_atualizado_em: "2026-10-01", textos: [], producoes: [], competencias: [], ...extra };
}

describe("match pesquisador × edital", () => {
  it("pondera as notas pelas áreas do edital e soma os termos encontrados", () => {
    const [c] = calcularMatch(edital, [pessoa("a", {
      competencias: [{ area_id: 1, score: 3, score_sugerido: null }, { area_id: 2, score: 0, score_sugerido: null }],
      textos: ["Pesquisa em realidade virtual"],
    })], nomes, hoje);
    expect(c!.detalhes.tema_areas).toBe(0.75);
    expect(c!.detalhes.tema_termos).toBe(0.5);
    expect(c!.aderencia).toBe(0.675);
    expect(c!.justificativa[0]).toBe("Nota 3 em Ambientes Imersivos / XR, área central do edital");
  });

  it("usa a nota sugerida com peso menor quando não há nota validada", () => {
    const [c] = calcularMatch(edital, [pessoa("a", { competencias: [{ area_id: 1, score: null, score_sugerido: 3 }] })], nomes, hoje);
    expect(c!.detalhes.areas[0]).toMatchObject({ origem: "sugerida", nota: 3 * FATOR_SUGERIDA });
    expect(c!.justificativa[0]).toMatch(/sugerida pelo Lattes/);
  });

  it("lista pendências de elegibilidade sem eliminar o nome", () => {
    const [c] = calcularMatch(edital, [pessoa("a", {
      formacao: "Mestrado em Computação", instituicao: "IFBA", lattes_atualizado_em: null, confianca_perfil: "Baixa",
      competencias: [{ area_id: 1, score: 3, score_sugerido: null }],
    })], nomes, hoje);
    expect(c!.elegivel).toBe(false);
    expect(c!.pendencias).toEqual([
      "Doutorado não consta no perfil (exigido para coordenar)",
      "Vínculo com a instituição executora a confirmar",
      "Currículo Lattes ainda não importado no sistema",
      "Perfil com confiança baixa: validar competências com o pesquisador",
    ]);
  });

  it("sugere como coordenação o nome mais aderente que tenha doutorado", () => {
    const r = calcularMatch(edital, [
      pessoa("mestre", { formacao: "Mestrado", competencias: [{ area_id: 1, score: 3, score_sugerido: null }, { area_id: 2, score: 3, score_sugerido: null }] }),
      pessoa("doutora", { competencias: [{ area_id: 1, score: 3, score_sugerido: null }] }),
      pessoa("colab", { competencias: [{ area_id: 1, score: 1, score_sugerido: null }] }),
      pessoa("fora", { competencias: [{ area_id: 2, score: 1, score_sugerido: null }] }),
    ], nomes, hoje);
    expect(r.map((c) => [c.pesquisador_id, c.papel_sugerido])).toEqual([["mestre", "equipe"], ["doutora", "coordenacao"], ["colab", "colaboracao"]]);
  });

  it("considera produção recente e ignora a antiga", () => {
    const [c] = calcularMatch(edital, [pessoa("a", {
      competencias: [{ area_id: 1, score: 2, score_sugerido: null }],
      producoes: [{ titulo: "Treinamento industrial em realidade virtual", ano: 2024 }, { titulo: "Realidade virtual em 2005", ano: 2005 }],
    })], nomes, hoje);
    expect(c!.detalhes.producoes_relacionadas).toEqual(["Treinamento industrial em realidade virtual (2024)"]);
    expect(c!.detalhes.termos_encontrados).toEqual(["realidade virtual", "treinamento industrial"]);
  });
});
