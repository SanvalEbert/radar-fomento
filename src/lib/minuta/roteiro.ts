import { z } from "zod";
import { chamarClaude, type Anexo, type ChamarModelo } from "@/lib/ia/modelo";
import { esquemaJson } from "@/lib/editais/esquema";
import type { EditalParaMinuta } from "./gerar";

/**
 * Minuta-roteiro: orienta o grupo de pesquisadores sobre o que o edital e os anexos esperam,
 * seção por seção, sem exigir um projeto pronto. É gerada em duas chamadas paralelas
 * (seções; visão geral e documentos) para caber no tempo de uma função.
 */
export const EsquemaSecoesRoteiro = z.object({
  secoes: z.array(z.object({
    secao: z.string().trim().min(1).describe("Nome da seção como aparece no formulário ou no anexo"),
    o_que_pedem: z.string().trim().min(1).describe("O que o edital e os anexos pedem nesta seção, com as regras de forma"),
    como_sera_avaliada: z.string().trim().describe("Critérios de avaliação ligados a esta seção, com peso ou nota quando o edital informa; vazio se o edital não liga critérios a ela"),
    limite: z.string().trim().describe("Limite de caracteres, páginas ou formato; vazio se não houver"),
    quem_escreve: z.string().trim().describe("Quem da equipe sugerida responde por esta seção (nome ou papel)"),
    perguntas_orientadoras: z.array(z.string().trim().min(1)).describe("De 2 a 4 perguntas que o grupo precisa responder para escrever a seção"),
    texto_inicial: z.string().trim().describe("Esqueleto curto do texto, com marcadores entre colchetes para o que o grupo deve preencher; sem inventar dados"),
    fonte: z.string().trim().describe("De onde vem a orientação: item do edital ou nome do anexo"),
  })).min(1),
});

export const EsquemaVisaoRoteiro = z.object({
  titulo_sugerido: z.string().trim().min(1).describe("Título provisório de trabalho para a proposta, com marcador se depender do grupo"),
  o_que_o_edital_espera: z.string().trim().min(1).describe("Em 4 a 6 frases: o que a agência quer financiar, para quem, com que resultado esperado"),
  requisitos_eliminatorios: z.array(z.string().trim().min(1)).describe("Condições que eliminam a proposta se não forem cumpridas"),
  equipe: z.array(z.object({
    pessoa: z.string().trim().min(1),
    papel: z.string().trim().min(1).describe("Coordenação, pesquisador(a), apoio etc."),
    contribuicao: z.string().trim().min(1).describe("O que a pessoa traz para esta chamada, a partir das competências informadas"),
  })).describe("Equipe sugerida a partir do match; vazio se não houver candidatos"),
  lacunas_da_equipe: z.array(z.string().trim().min(1)).describe("Competências ou vínculos que o edital pede e a equipe sugerida não cobre"),
  documentos: z.array(z.object({
    documento: z.string().trim().min(1),
    origem: z.string().trim().describe("Item do edital ou anexo que exige"),
    quem_providencia: z.string().trim().describe("Coordenação, instituição, parceiro etc."),
    observacao: z.string().trim().describe("Formato, assinatura, tamanho máximo, prazo; vazio se nada"),
  })),
  orcamento: z.object({
    teto: z.string().trim().describe("Valor máximo por proposta e faixas; vazio se o edital não informa"),
    itens_financiaveis: z.array(z.string().trim().min(1)),
    vedacoes: z.array(z.string().trim().min(1)).describe("Despesas que o edital proíbe"),
    contrapartida: z.string().trim().describe("Contrapartida exigida; vazio se não houver"),
  }),
  pendencias: z.array(z.string().trim().min(1)).describe("Decisões que o grupo precisa tomar antes de escrever"),
  alertas: z.array(z.string().trim().min(1)).describe("Riscos para a submissão, divergências entre edital e anexos, informações ausentes"),
});

export type SecaoRoteiro = z.infer<typeof EsquemaSecoesRoteiro>["secoes"][number];
export type Roteiro = z.infer<typeof EsquemaVisaoRoteiro> & { secoes: SecaoRoteiro[] };

export interface MembroEquipe { nome: string; formacao: string | null; papel_sugerido: string | null; aderencia: number; justificativa: string[] }

export const SISTEMA_ROTEIRO = [
  "Você prepara, para um grupo de pesquisadores, um roteiro de submissão a um edital de fomento.",
  "O roteiro diz o que o edital e seus anexos esperam e como a proposta será avaliada, para o grupo saber o que escrever e quem escreve cada parte.",
  "Use somente o que está nos documentos anexados (edital e anexos) e nos dados da equipe. Não invente números, parceiros, resultados nem referências.",
  "Quando os anexos trazem um modelo de proposta (por exemplo, Anexo I com a estrutura do projeto), as seções do roteiro seguem esse modelo, na ordem dele.",
  "Quando uma informação não aparece nos documentos, diga isso; não complete com suposições.",
  "Escreva em português, em linguagem direta, sem adjetivos de valor e sem superlativos. Seja conciso: frases curtas, sem repetir o mesmo conteúdo em campos diferentes.",
].join("\n");

function contexto(edital: EditalParaMinuta, equipe: MembroEquipe[], ideia: string | null, anexos: string[], produtos: { produto: string; exigencia: string; descricao: string }[] = []) {
  const secoes = edital.secoes_formulario.length
    ? edital.secoes_formulario.map((s) => `- ${s.nome}${s.limite_caracteres ? ` (até ${s.limite_caracteres} caracteres)` : ""}${s.orientacao ? `: ${s.orientacao}` : ""}`).join("\n")
    : "não identificadas na leitura";
  return [
    `EDITAL: ${edital.titulo}`,
    `Objetivo: ${edital.objetivo ?? "não informado"}`,
    `Linhas temáticas: ${edital.linhas_tematicas.join("; ") || "não informadas"}`,
    `Vigência: ${edital.vigencia_meses ? `${edital.vigencia_meses} meses` : "não informada"}`,
    `Critérios de avaliação (leitura prévia): ${JSON.stringify(edital.criterios_avaliacao)}`,
    `Seções do formulário (leitura prévia):\n${secoes}`,
    `Anexos disponíveis: ${anexos.join("; ") || "nenhum anexo foi encontrado; trabalhe só com o edital e registre isso em alertas"}`,
    "",
    "EQUIPE SUGERIDA PELO MATCH (aderência de 0 a 1):",
    equipe.length
      ? equipe.map((m) => `- ${m.nome} (${m.formacao ?? "formação não informada"}; papel sugerido: ${m.papel_sugerido ?? "não definido"}; aderência ${m.aderencia.toFixed(2)}): ${m.justificativa.join("; ")}`).join("\n")
      : "nenhum candidato; deixe a equipe vazia e registre em lacunas_da_equipe o perfil que o edital pede.",
    "",
    `IDEIA DO GRUPO: ${ideia?.trim() || "não informada; o roteiro deve orientar a construção da ideia a partir das linhas do edital."}`,
    "",
    "PRODUTOS IDENTIFICADOS NO EDITAL (considere-os nas seções de resultados, metas e impactos):",
    produtos.length ? produtos.map((p) => `- ${p.produto} (${p.exigencia}): ${p.descricao}`).join("\n") : "não identificados.",
  ].join("\n");
}

export async function gerarRoteiro(
  edital: EditalParaMinuta,
  documentos: Anexo[],
  equipe: MembroEquipe[],
  ideia: string | null,
  chamar: ChamarModelo = chamarClaude,
  produtos: { produto: string; exigencia: string; descricao: string }[] = [],
): Promise<Roteiro & { modelo: string }> {
  if (!documentos.length) throw new Error("O arquivo do edital não está disponível. Envie o PDF do edital novamente.");
  const base = contexto(edital, equipe, ideia, documentos.filter((d) => d.titulo.startsWith("ANEXO")).map((d) => d.titulo.replace(/^ANEXO - /, "")), produtos);
  const [secoes, visao] = await Promise.all([
    chamar({
      sistema: SISTEMA_ROTEIRO,
      instrucao: `${base}\n\nMonte as seções do roteiro, uma entrada por seção que a proposta precisa ter (siga o modelo do anexo de proposta quando houver; senão, o formulário). Inclua orçamento e cronograma de execução como seções quando o edital os pede.`,
      anexos: documentos,
      ferramenta: { nome: "registrar_secoes", descricao: "Registra as seções do roteiro de submissão", esquema: esquemaJson(EsquemaSecoesRoteiro) },
      maxTokens: 16_000,
    }),
    chamar({
      sistema: SISTEMA_ROTEIRO,
      instrucao: `${base}\n\nMonte a visão geral do roteiro: o que o edital espera, requisitos eliminatórios, equipe e lacunas, documentos a providenciar, regras de orçamento, pendências e alertas.`,
      anexos: documentos,
      ferramenta: { nome: "registrar_visao", descricao: "Registra a visão geral do roteiro de submissão", esquema: esquemaJson(EsquemaVisaoRoteiro) },
      maxTokens: 10_000,
    }),
  ]);
  return {
    ...EsquemaVisaoRoteiro.parse(visao.dados),
    secoes: EsquemaSecoesRoteiro.parse(secoes.dados).secoes,
    modelo: secoes.modelo,
  };
}
