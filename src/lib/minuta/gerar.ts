import { z } from "zod";
import { chamarClaude, type Anexo, type ChamarModelo } from "@/lib/ia/modelo";
import { esquemaJson } from "@/lib/editais/esquema";

export const EsquemaMinuta = z.object({
  titulo_projeto: z.string().trim().min(1),
  secoes: z.array(z.object({
    secao: z.string().trim().min(1).describe("Nome da seção do formulário"),
    o_que_o_edital_pede: z.string().trim().min(1),
    o_que_o_projeto_tem: z.string().trim().describe("O que o projeto já traz para esta seção; vazio se nada"),
    ajuste_sugerido: z.string().trim().describe("O que mudar no texto do projeto; vazio se já atende"),
    texto_proposto: z.string().trim().describe("Texto pronto para colar no campo, escrito a partir do projeto, sem inventar dados"),
    situacao: z.enum(["pronta", "ajustar", "falta_conteudo"]),
    limite_caracteres: z.number().int().positive().nullable(),
  })).min(1),
  alertas: z.array(z.string().trim().min(1)).describe("Riscos para a submissão: requisitos não atendidos, documentos faltando, desalinhamento com as linhas temáticas"),
});
export type Minuta = z.infer<typeof EsquemaMinuta>;

export interface EditalParaMinuta {
  titulo: string;
  objetivo: string | null;
  linhas_tematicas: string[];
  criterios_avaliacao: unknown;
  secoes_formulario: { nome: string; limite_caracteres: number | null; orientacao: string | null }[];
  documentos_exigidos: string[];
  elegibilidade: unknown;
  valores: unknown;
  vigencia_meses: number | null;
}

export const SISTEMA_MINUTA = [
  "Você ajuda pesquisadores da Universidade SENAI CIMATEC a adequar um projeto existente a um edital de fomento.",
  "Trabalhe somente com o que está no projeto anexado e nos dados do edital. Não invente resultados, números, parceiros ou referências.",
  "Quando o projeto não tiver conteúdo para uma seção, marque falta_conteudo e escreva no texto_proposto apenas um esqueleto com marcadores entre colchetes, como [informar meta].",
  "Respeite os limites de caracteres. Escreva em português, em linguagem acadêmica direta, sem adjetivos de valor e sem superlativos.",
  "A minuta orienta o preenchimento; o envio na plataforma é feito pelo proponente.",
].join("\n");

export function instrucaoMinuta(edital: EditalParaMinuta) {
  const secoes = edital.secoes_formulario.length
    ? edital.secoes_formulario.map((s) => `- ${s.nome}${s.limite_caracteres ? ` (até ${s.limite_caracteres} caracteres)` : ""}${s.orientacao ? `: ${s.orientacao}` : ""}`).join("\n")
    : "O edital não lista as seções do formulário. Use as seções usuais de propostas de pesquisa (Resumo, Justificativa, Objetivos e metas, Metodologia, Equipe, Cronograma, Orçamento, Resultados esperados) e registre isso em alertas.";
  return [
    "Compare o projeto anexado com o edital abaixo e preencha os campos do esquema registrar_minuta, uma entrada por seção do formulário.",
    "",
    `EDITAL: ${edital.titulo}`,
    `Objetivo: ${edital.objetivo ?? "não informado"}`,
    `Linhas temáticas: ${edital.linhas_tematicas.join("; ") || "não informadas"}`,
    `Vigência: ${edital.vigencia_meses ? `${edital.vigencia_meses} meses` : "não informada"}`,
    `Critérios de avaliação: ${JSON.stringify(edital.criterios_avaliacao)}`,
    `Elegibilidade: ${JSON.stringify(edital.elegibilidade)}`,
    `Valores: ${JSON.stringify(edital.valores)}`,
    `Documentos exigidos: ${edital.documentos_exigidos.join("; ") || "não informados"}`,
    "",
    "SEÇÕES DO FORMULÁRIO:",
    secoes,
  ].join("\n");
}

/** Confere limites de caracteres sem depender do modelo: texto acima do limite vira "ajustar". */
export function conferirLimites(minuta: Minuta): Minuta {
  return {
    ...minuta,
    secoes: minuta.secoes.map((s) => {
      if (s.limite_caracteres && s.texto_proposto.length > s.limite_caracteres) {
        const aviso = `Texto proposto com ${s.texto_proposto.length} caracteres, acima do limite de ${s.limite_caracteres}.`;
        return { ...s, situacao: "ajustar" as const, ajuste_sugerido: [s.ajuste_sugerido, aviso].filter(Boolean).join(" ") };
      }
      return s;
    }),
  };
}

export async function gerarMinuta(edital: EditalParaMinuta, projeto: Anexo, chamar: ChamarModelo = chamarClaude) {
  const { dados, modelo } = await chamar({
    sistema: SISTEMA_MINUTA,
    instrucao: instrucaoMinuta(edital),
    anexos: [projeto],
    ferramenta: { nome: "registrar_minuta", descricao: "Registra a minuta de adequação do projeto ao edital", esquema: esquemaJson(EsquemaMinuta) },
    maxTokens: 16_000,
  });
  return { ...conferirLimites(EsquemaMinuta.parse(dados)), modelo };
}
