import { z } from "zod";

const texto = z.string().trim().min(1);
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data no formato AAAA-MM-DD");

export const TIPOS_MARCO = ["publicacao", "submissao", "resultado_preliminar", "recurso", "resultado_final", "contratacao", "outro"] as const;

export const EsquemaEdital = z.object({
  titulo: texto.describe("Título oficial da chamada ou edital"),
  numero: z.string().nullable().describe("Número da chamada, por exemplo 'Chamada CNPq nº 12/2026'; null se não houver"),
  agencia: z.string().nullable().describe("Agência ou instituição que publica (CNPq, CAPES, FINEP, FAPESB...)"),
  plataforma_submissao: z.string().nullable().describe("Onde a proposta é enviada (ex.: Plataforma Carlos Chagas)"),
  objetivo: texto.describe("Objetivo da chamada, em até 3 frases, com as palavras do edital"),
  resumo: texto.describe("Resumo de até 6 frases para um pesquisador decidir se vale submeter"),
  linhas_tematicas: z.array(texto).describe("Linhas, eixos ou temas aceitos, como aparecem no edital"),
  palavras_chave: z.array(texto).max(20).describe("Até 20 termos técnicos que caracterizam o tema da chamada"),
  elegibilidade: z.array(z.object({
    descricao: texto,
    tipo: z.enum(["titulacao", "vinculo", "lattes", "bolsa_produtividade", "instituicao", "outro"]),
    obrigatorio: z.boolean(),
    valor: z.string().nullable().describe("Para titulação: 'doutorado', 'mestrado'...; para vínculo, o tipo exigido; senão null"),
  })).describe("Requisitos para o proponente, a equipe e a instituição"),
  valores: z.array(z.object({
    descricao: texto,
    valor_min: z.number().nullable(),
    valor_max: z.number().nullable(),
    moeda: z.string().default("BRL"),
  })).describe("Faixas de valor, teto por proposta e orçamento global"),
  vigencia_meses: z.number().int().positive().nullable(),
  itens_financiaveis: z.array(texto),
  documentos_exigidos: z.array(texto),
  criterios_avaliacao: z.array(z.object({ criterio: texto, peso: z.number().nullable() })),
  secoes_formulario: z.array(z.object({
    nome: texto,
    limite_caracteres: z.number().int().positive().nullable(),
    orientacao: z.string().nullable(),
  })).describe("Campos ou seções que a proposta precisa preencher; se o edital não listar, deixe vazio"),
  cronograma: z.array(z.object({
    nome: texto,
    data: dataIso.nullable(),
    data_fim: dataIso.nullable(),
    tipo: z.enum(TIPOS_MARCO),
  })).describe("Marcos do edital em ordem, com datas como aparecem no texto"),
  areas_relacionadas: z.array(z.object({
    area_id: z.number().int(),
    peso: z.number().int().min(1).max(3).describe("3 = tema central da chamada; 2 = importante; 1 = complementar"),
    motivo: texto,
  })).describe("Áreas da taxonomia de competências que a chamada pede, usando apenas os ids fornecidos"),
  observacoes: z.array(texto).describe("Pontos de atenção: vedações, contrapartidas, limites de propostas por instituição etc."),
});

export type Edital = z.infer<typeof EsquemaEdital>;

export function esquemaJson(esquema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(esquema, { target: "draft-7", io: "input" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}
