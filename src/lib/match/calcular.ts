import { normalizarTexto } from "@/lib/normalizar";

export interface EditalParaMatch {
  areas_relacionadas: { area_id: number; peso: number; motivo?: string }[];
  palavras_chave: string[];
  linhas_tematicas: string[];
  elegibilidade: { descricao: string; tipo: string; obrigatorio: boolean; valor: string | null }[];
}

export interface PesquisadorParaMatch {
  id: string;
  nome: string;
  instituicao: string | null;
  formacao: string | null;
  confianca_perfil: string | null;
  lattes_atualizado_em: string | null;
  textos: (string | null)[];
  producoes: { titulo: string; ano: number | null; palavras_chave?: string[] }[];
  competencias: { area_id: number; score: number | null; score_sugerido: number | null }[];
}

export interface Candidato {
  pesquisador_id: string;
  aderencia: number;
  elegivel: boolean;
  pendencias: string[];
  papel_sugerido: "coordenacao" | "equipe" | "colaboracao" | null;
  justificativa: string[];
  detalhes: {
    tema_areas: number;
    tema_termos: number;
    areas: { area_id: number; nome: string; peso: number; nota: number; origem: "validada" | "sugerida" | "sem_nota" }[];
    termos_encontrados: string[];
    producoes_relacionadas: string[];
  };
}

export const PESOS = { areas: 0.7, termos: 0.3 } as const;
/** Nota sugerida (lida do Lattes, ainda não validada) vale menos que a validada. */
export const FATOR_SUGERIDA = 0.8;
const LIMIAR_LISTA = 0.15;

const temTermo = (texto: string, termo: string) => {
  const t = normalizarTexto(termo);
  return t.length >= 3 && ` ${texto} `.includes(` ${t} `);
};

export function exigeDoutorado(edital: EditalParaMatch) {
  return edital.elegibilidade.some((r) => r.obrigatorio && r.tipo === "titulacao" && /doutor/.test(normalizarTexto(r.valor ?? r.descricao)));
}

function pendenciasDe(p: PesquisadorParaMatch, edital: EditalParaMatch, hoje: Date): { pendencias: string[]; semDoutorado: boolean } {
  const pendencias: string[] = [];
  const formacao = normalizarTexto(p.formacao);
  const temDoutorado = /\bdoutor|\bph d\b|\bphd\b|pos doutor/.test(formacao);
  let semDoutorado = false;
  for (const r of edital.elegibilidade.filter((x) => x.obrigatorio)) {
    if (r.tipo === "titulacao" && /doutor/.test(normalizarTexto(r.valor ?? r.descricao)) && !temDoutorado) {
      semDoutorado = true;
      pendencias.push(formacao ? "Doutorado não consta no perfil (exigido para coordenar)" : "Titulação a confirmar (doutorado exigido para coordenar)");
    }
    if ((r.tipo === "vinculo" || r.tipo === "instituicao") && !/senai cimatec/.test(normalizarTexto(p.instituicao))) {
      pendencias.push("Vínculo com a instituição executora a confirmar");
    }
    if (r.tipo === "lattes") {
      if (!p.lattes_atualizado_em) pendencias.push("Currículo Lattes ainda não importado no sistema");
      else if ((hoje.getTime() - new Date(p.lattes_atualizado_em).getTime()) / 86_400_000 > 365) pendencias.push("Lattes atualizado há mais de 12 meses");
    }
  }
  if (p.confianca_perfil === "Baixa") pendencias.push("Perfil com confiança baixa: validar competências com o pesquisador");
  return { pendencias: [...new Set(pendencias)], semDoutorado };
}

/**
 * Calcula a aderência de cada pesquisador ao edital (0 a 1), de forma determinística:
 * 70% vem das notas nas áreas que o edital pede (ponderadas pelo peso de cada área)
 * e 30% dos termos do edital encontrados no perfil e na produção recente.
 * Requisitos não confirmados viram pendências; não eliminam o nome da lista.
 */
export function calcularMatch(
  edital: EditalParaMatch,
  pessoas: PesquisadorParaMatch[],
  nomesAreas: Map<number, string>,
  hoje = new Date(),
): Candidato[] {
  const somaPesos = edital.areas_relacionadas.reduce((s, a) => s + a.peso, 0);
  const termos = [...new Set([...edital.palavras_chave, ...edital.linhas_tematicas].map((t) => t.trim()).filter(Boolean))];
  const anoMinimo = hoje.getFullYear() - 8;

  const candidatos = pessoas.map((p): Candidato => {
    const areas = edital.areas_relacionadas.map((a) => {
      const c = p.competencias.find((x) => x.area_id === a.area_id);
      const validada = c?.score ?? null;
      const sugerida = c?.score_sugerido ?? null;
      const nota = validada ?? (sugerida !== null ? sugerida * FATOR_SUGERIDA : 0);
      return { area_id: a.area_id, nome: nomesAreas.get(a.area_id) ?? `Área ${a.area_id}`, peso: a.peso, nota, origem: (validada !== null ? "validada" : sugerida !== null ? "sugerida" : "sem_nota") as "validada" | "sugerida" | "sem_nota" };
    });
    const temaAreas = somaPesos ? areas.reduce((s, a) => s + a.peso * (a.nota / 3), 0) / somaPesos : 0;

    const recentes = p.producoes.filter((x) => x.ano === null || x.ano >= anoMinimo);
    const textoPerfil = normalizarTexto([...p.textos, ...recentes.map((x) => [x.titulo, ...(x.palavras_chave ?? [])].join(" "))].join(" "));
    const termosEncontrados = termos.filter((t) => temTermo(textoPerfil, t));
    const temaTermos = termos.length ? Math.min(1, termosEncontrados.length / Math.min(termos.length, 6)) : 0;
    const producoesRelacionadas = recentes
      .filter((x) => termos.some((t) => temTermo(normalizarTexto([x.titulo, ...(x.palavras_chave ?? [])].join(" ")), t)))
      .slice(0, 3)
      .map((x) => `${x.titulo}${x.ano ? ` (${x.ano})` : ""}`);

    const aderencia = Math.round((PESOS.areas * temaAreas + PESOS.termos * temaTermos) * 1000) / 1000;
    const { pendencias, semDoutorado } = pendenciasDe(p, edital, hoje);

    const justificativa = [
      ...areas
        .filter((a) => a.nota >= 2)
        .sort((x, y) => y.peso - x.peso || y.nota - x.nota)
        .map((a) => `Nota ${Number.isInteger(a.nota) ? a.nota : a.nota.toFixed(1).replace(".", ",")} em ${a.nome}${a.origem === "sugerida" ? " (sugerida pelo Lattes)" : ""}${a.peso === 3 ? ", área central do edital" : ""}`),
      ...(termosEncontrados.length ? [`Termos do edital no perfil: ${termosEncontrados.slice(0, 5).join(", ")}`] : []),
      ...(producoesRelacionadas.length ? [`Produção relacionada: ${producoesRelacionadas.join("; ")}`] : []),
    ];

    return {
      pesquisador_id: p.id,
      aderencia,
      elegivel: pendencias.length === 0,
      pendencias,
      papel_sugerido: null,
      justificativa,
      detalhes: { tema_areas: Math.round(temaAreas * 1000) / 1000, tema_termos: Math.round(temaTermos * 1000) / 1000, areas, termos_encontrados: termosEncontrados, producoes_relacionadas: producoesRelacionadas },
      ...(semDoutorado ? { _semDoutorado: true } : {}),
    } as Candidato & { _semDoutorado?: boolean };
  });

  const ordenados = (candidatos as (Candidato & { _semDoutorado?: boolean })[])
    .filter((c) => c.aderencia >= LIMIAR_LISTA)
    .sort((a, b) => b.aderencia - a.aderencia || a.pesquisador_id.localeCompare(b.pesquisador_id));

  const doutorado = exigeDoutorado(edital);
  const coordenador = ordenados.find((c) => !(doutorado && c._semDoutorado) && c.aderencia >= 0.4);
  return ordenados.map(({ _semDoutorado: _, ...c }) => ({
    ...c,
    papel_sugerido: c.pesquisador_id === coordenador?.pesquisador_id ? "coordenacao" : c.aderencia >= 0.4 ? "equipe" : "colaboracao",
  }));
}
