import { normalizarTexto } from "@/lib/normalizar";
import type { CurriculoLattes } from "@/lib/lattes/parser";

export interface Area {
  id: number;
  nome: string;
  termos_busca: string[];
}

export interface SugestaoCompetencia {
  areaId: number;
  scoreSugerido: 0 | 1 | 2 | 3;
  evidencias: string[];
}

/**
 * Termos em português, somados aos termos (em inglês) da taxonomia da planilha.
 * Um termo terminado em "*" casa com qualquer palavra que comece com ele.
 */
export const TERMOS_PT: Record<string, string[]> = {
  "Ambientes Imersivos / XR": ["realidade virtual", "realidade aumentada", "realidade mista", "realidade estendida", "metaverso", "imersiv*", "ambientes virtuais", "ambiente virtual 3d"],
  "Inteligência Artificial / ML": ["inteligencia artificial", "aprendizado de maquina", "aprendizagem de maquina", "redes neurais", "aprendizado profundo", "ia generativa", "agentes inteligentes", "visao computacional", "processamento de linguagem natural", "reconhecimento de padroes"],
  "Ciência de Dados": ["ciencia de dados", "mineracao de dados", "analise de dados", "big data", "engenharia de dados", "learning analytics"],
  "Cibersegurança": ["seguranca da informacao", "ciberseguranca", "seguranca cibernetica", "privacidade de dados", "criptografia"],
  "Computação de Alto Desempenho": ["alto desempenho", "computacao paralela", "processamento paralelo", "supercomputa*", "gpu"],
  "Computação Quântica": ["quantic*", "quantum"],
  "Cloud / Redes / Sistemas Distribuídos": ["computacao em nuvem", "nuvem", "redes de computadores", "sistemas distribuidos", "computacao de borda", "virtualizacao"],
  "HCI / UX / Acessibilidade": ["interacao humano computador", "ihc", "usabilidade", "experiencia do usuario", "acessibilidade", "ergonomia", "fatores humanos", "rastreamento ocular", "eeg", "biofeedback"],
  "Engenharia de Software": ["engenharia de software", "arquitetura de software", "desenvolvimento de software", "teste de software", "requisitos de software"],
  "Indústria 4.0 / Smart Cities / IoT": ["industria 4 0", "industria 5 0", "cidades inteligentes", "cidade inteligente", "internet das coisas", "iot", "gemeo digital", "gemeos digitais", "manufatura"],
  "Educação / EdTech": ["educacao", "ensino", "aprendizagem", "ambiente virtual de aprendizagem", "tecnologia educacional", "formacao de professores", "treinamento", "ead"],
};

export function compilar(termos: string[]): RegExp[] {
  return termos
    .map((t) => {
      const prefixo = t.endsWith("*");
      const n = normalizarTexto(prefixo ? t.slice(0, -1) : t);
      if (!n) return null;
      const corpo = n.replace(/ /g, "\\s+");
      return new RegExp(`(^|\\s)${corpo}${prefixo ? "" : "(\\s|$)"}`);
    })
    .filter((r): r is RegExp => r !== null);
}

/** Converte a quantidade de evidências na escala 0–3 usada na matriz da planilha. */
export function escalaPorEvidencias(n: number): 0 | 1 | 2 | 3 {
  if (n <= 0) return 0;
  if (n <= 2) return 1;
  if (n <= 5) return 2;
  return 3;
}

/**
 * Sugere a nota de cada área a partir do currículo: conta produções recentes (e o resumo)
 * cujo título, veículo ou palavras-chave contêm termos da área. É determinístico e auditável:
 * cada nota vem com os títulos que a sustentam. Nunca substitui a nota validada.
 */
export function sugerirCompetencias(
  cv: Pick<CurriculoLattes, "producoes" | "resumo" | "areasAtuacao">,
  areas: Area[],
  anoAtual = new Date().getFullYear(),
  janelaAnos = 8,
): SugestaoCompetencia[] {
  const recentes = cv.producoes.filter((p) => p.ano !== null && p.ano >= anoAtual - janelaAnos);
  const textos = recentes.map((p) => ({
    titulo: p.titulo,
    texto: normalizarTexto([p.titulo, p.veiculo ?? "", ...p.palavrasChave].join(" ")),
  }));
  const perfil = normalizarTexto([cv.resumo ?? "", ...cv.areasAtuacao].join(" "));

  return areas.map((area) => {
    const regras = compilar([...(TERMOS_PT[area.nome] ?? []), ...area.termos_busca]);
    const casa = (t: string) => regras.some((r) => r.test(t));
    const evidencias = textos.filter((t) => casa(t.texto)).map((t) => t.titulo);
    const total = evidencias.length + (casa(perfil) ? 1 : 0);
    return { areaId: area.id, scoreSugerido: escalaPorEvidencias(total), evidencias: evidencias.slice(0, 5) };
  });
}
