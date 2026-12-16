import { XMLParser } from "fast-xml-parser";
import { dataLattesParaIso, normalizarOrcid } from "@/lib/normalizar";

export type TipoProducao = "artigo" | "evento" | "livro" | "capitulo" | "orientacao" | "projeto" | "patente" | "software";

export interface ProducaoLattes {
  tipo: TipoProducao;
  titulo: string;
  ano: number | null;
  veiculo: string | null;
  doi: string | null;
  palavrasChave: string[];
  papel: string | null;
}

export interface FormacaoLattes {
  nivel: string;
  curso: string | null;
  instituicao: string | null;
  anoConclusao: number | null;
  titulo: string | null;
}

export interface CurriculoLattes {
  lattesId: string | null;
  nome: string;
  orcid: string | null;
  atualizadoEm: string | null;
  resumo: string | null;
  formacao: FormacaoLattes[];
  areasAtuacao: string[];
  producoes: ProducaoLattes[];
}

type No = Record<string, unknown>;

export class LattesInvalidoError extends Error {}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
});

/** Todos os elementos com a tag `nome` em qualquer nível abaixo de `no`. */
function todos(no: unknown, nome: string): No[] {
  const achados: No[] = [];
  const visitar = (atual: unknown) => {
    if (Array.isArray(atual)) return atual.forEach(visitar);
    if (!atual || typeof atual !== "object") return;
    for (const [chave, valor] of Object.entries(atual as No)) {
      if (chave === nome) {
        for (const item of Array.isArray(valor) ? valor : [valor]) {
          if (item && typeof item === "object") achados.push(item as No);
        }
      }
      if (valor && typeof valor === "object") visitar(valor);
    }
  };
  visitar(no);
  return achados;
}

function primeiro(no: No, nome: string): No | undefined {
  const v = no[nome];
  const item = Array.isArray(v) ? v[0] : v;
  return item && typeof item === "object" ? (item as No) : undefined;
}

function attr(no: No | undefined, nome: string): string | null {
  const v = no?.[nome];
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s : null;
}

function ano(v: string | null): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 1900 && n < 2200 ? n : null;
}

function palavras(no: No): string[] {
  const pc = primeiro(no, "PALAVRAS-CHAVE");
  if (!pc) return [];
  return [1, 2, 3, 4, 5, 6].map((i) => attr(pc, `PALAVRA-CHAVE-${i}`)).filter((p): p is string => !!p);
}

function coletar(
  raiz: No,
  tag: string,
  tipo: TipoProducao,
  basicos: string,
  campoTitulo: string,
  campoAno: string,
  detalhe?: { tag: string; campo: string },
): ProducaoLattes[] {
  return todos(raiz, tag).flatMap((no) => {
    const b = primeiro(no, basicos);
    const titulo = attr(b, campoTitulo);
    if (!titulo) return [];
    return [{
      tipo,
      titulo,
      ano: ano(attr(b, campoAno)),
      veiculo: detalhe ? attr(primeiro(no, detalhe.tag), detalhe.campo) : null,
      doi: attr(b, "DOI"),
      palavrasChave: palavras(no),
      papel: null,
    }];
  });
}

const NIVEIS = ["POS-DOUTORADO", "DOUTORADO", "MESTRADO", "MESTRADO-PROFISSIONALIZANTE", "ESPECIALIZACAO", "GRADUACAO"];

export function parseLattesXml(xml: string): CurriculoLattes {
  let doc: No;
  try {
    doc = parser.parse(xml) as No;
  } catch (e) {
    throw new LattesInvalidoError(`XML ilegível: ${(e as Error).message}`);
  }
  const cv = primeiro(doc, "CURRICULO-VITAE");
  const gerais = cv && primeiro(cv, "DADOS-GERAIS");
  const nome = attr(gerais, "NOME-COMPLETO");
  if (!cv || !gerais || !nome) {
    throw new LattesInvalidoError("O arquivo não é um currículo Lattes: faltam CURRICULO-VITAE ou DADOS-GERAIS.");
  }

  const formacaoNo = primeiro(gerais, "FORMACAO-ACADEMICA-TITULACAO");
  const formacao: FormacaoLattes[] = formacaoNo
    ? NIVEIS.flatMap((nivel) =>
        todos(formacaoNo, nivel).map((f) => ({
          nivel,
          curso: attr(f, "NOME-CURSO"),
          instituicao: attr(f, "NOME-INSTITUICAO"),
          anoConclusao: ano(attr(f, "ANO-DE-CONCLUSAO")),
          titulo: attr(f, "TITULO-DA-DISSERTACAO-TESE") ?? attr(f, "TITULO-DO-TRABALHO-DE-CONCLUSAO-DE-CURSO"),
        })),
      )
    : [];

  const areasAtuacao = [
    ...new Set(
      todos(gerais, "AREA-DE-ATUACAO").flatMap((a) =>
        ["NOME-DA-ESPECIALIDADE", "NOME-DA-SUB-AREA-DO-CONHECIMENTO", "NOME-DA-AREA-DO-CONHECIMENTO"]
          .map((c) => attr(a, c))
          .filter((v): v is string => !!v),
      ),
    ),
  ];

  const projetos: ProducaoLattes[] = todos(gerais, "PROJETO-DE-PESQUISA").flatMap((p) => {
    const titulo = attr(p, "NOME-DO-PROJETO");
    if (!titulo) return [];
    const integrantes = todos(p, "INTEGRANTES-DO-PROJETO");
    const eu = integrantes.find((i) => attr(i, "NOME-COMPLETO") === nome);
    return [{
      tipo: "projeto" as const,
      titulo,
      ano: ano(attr(p, "ANO-INICIO")),
      veiculo: attr(p, "NATUREZA"),
      doi: null,
      palavrasChave: palavras(p),
      papel: eu ? (attr(eu, "FLAG-RESPONSAVEL") === "SIM" ? "coordenador" : "integrante") : null,
    }];
  });

  const producoes = [
    ...coletar(cv, "ARTIGO-PUBLICADO", "artigo", "DADOS-BASICOS-DO-ARTIGO", "TITULO-DO-ARTIGO", "ANO-DO-ARTIGO", { tag: "DETALHAMENTO-DO-ARTIGO", campo: "TITULO-DO-PERIODICO-OU-REVISTA" }),
    ...coletar(cv, "TRABALHO-EM-EVENTOS", "evento", "DADOS-BASICOS-DO-TRABALHO", "TITULO-DO-TRABALHO", "ANO-DO-TRABALHO", { tag: "DETALHAMENTO-DO-TRABALHO", campo: "NOME-DO-EVENTO" }),
    ...coletar(cv, "LIVRO-PUBLICADO-OU-ORGANIZADO", "livro", "DADOS-BASICOS-DO-LIVRO", "TITULO-DO-LIVRO", "ANO", { tag: "DETALHAMENTO-DO-LIVRO", campo: "NOME-DA-EDITORA" }),
    ...coletar(cv, "CAPITULO-DE-LIVRO-PUBLICADO", "capitulo", "DADOS-BASICOS-DO-CAPITULO", "TITULO-DO-CAPITULO-DO-LIVRO", "ANO", { tag: "DETALHAMENTO-DO-CAPITULO", campo: "TITULO-DO-LIVRO" }),
    ...coletar(cv, "SOFTWARE", "software", "DADOS-BASICOS-DO-SOFTWARE", "TITULO-DO-SOFTWARE", "ANO"),
    ...coletar(cv, "PATENTE", "patente", "DADOS-BASICOS-DA-PATENTE", "TITULO", "ANO-DESENVOLVIMENTO"),
    ...["MESTRADO", "DOUTORADO", "POS-DOUTORADO"].flatMap((n) =>
      coletar(cv, `ORIENTACOES-CONCLUIDAS-PARA-${n}`, "orientacao", `DADOS-BASICOS-DE-ORIENTACOES-CONCLUIDAS-PARA-${n}`, "TITULO", "ANO", { tag: `DETALHAMENTO-DE-ORIENTACOES-CONCLUIDAS-PARA-${n}`, campo: "NOME-DA-INSTITUICAO" }),
    ),
    ...projetos,
  ];

  return {
    lattesId: attr(cv, "NUMERO-IDENTIFICADOR"),
    nome,
    orcid: normalizarOrcid(attr(gerais, "ORCID-ID")),
    atualizadoEm: dataLattesParaIso(attr(cv, "DATA-ATUALIZACAO")),
    resumo: attr(primeiro(gerais, "RESUMO-CV"), "TEXTO-RESUMO-CV-RH"),
    formacao,
    areasAtuacao,
    producoes,
  };
}
