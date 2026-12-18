import { z } from "zod";
import { chamarClaude, type Anexo, type ChamarModelo } from "@/lib/ia/modelo";
import { esquemaJson } from "@/lib/editais/esquema";

export const CATEGORIAS = {
  pesquisadores_doutores: "Pesquisadores doutores",
  pesquisadores_mestres: "Pesquisadores mestres",
  pos_doutorandos: "Pós-doutorandos",
  estudantes_doutorado: "Estudantes de doutorado",
  estudantes_mestrado: "Estudantes de mestrado",
  estudantes_graduacao: "Estudantes de graduação (iniciação científica)",
  tecnicos: "Técnicos e apoio",
  pesquisadores_outras_instituicoes: "Pesquisadores de outras instituições",
  pesquisadores_estrangeiros: "Pesquisadores do exterior",
  empresas: "Empresas",
  setor_publico: "Órgãos públicos (prefeituras, consórcios)",
  sociedade_civil: "Sociedade civil e comunidades",
} as const;
export type Categoria = keyof typeof CATEGORIAS;

const SITUACAO = z.enum(["obrigatorio", "permitido", "vedado", "nao_informado"]);

export const EsquemaRegrasEquipe = z.object({
  tamanho_minimo: z.number().int().nullable().describe("Número mínimo de membros da equipe, se o edital fixar; senão null"),
  tamanho_maximo: z.number().int().nullable().describe("Número máximo de membros da equipe, se o edital fixar; senão null"),
  coordenacao: z.string().trim().describe("Requisitos do coordenador ou proponente (titulação, vínculo, bolsa, Lattes)"),
  categorias: z.array(z.object({
    categoria: z.enum(Object.keys(CATEGORIAS) as [Categoria, ...Categoria[]]),
    situacao: SITUACAO.describe("obrigatorio: o edital exige; permitido: o edital admite; vedado: o edital proíbe; nao_informado: o edital não trata"),
    detalhe: z.string().trim().describe("Condições, limites e item do edital; vazio se nada"),
  })).describe("Uma entrada para cada categoria da lista, sem omitir nenhuma"),
  parcerias: z.array(z.string().trim().min(1)).describe("Parcerias institucionais exigidas ou permitidas (ex.: município, ICT parceira, empresa), com as condições"),
  bolsas: z.array(z.string().trim().min(1)).describe("Modalidades de bolsa previstas para a equipe, com quem pode receber"),
  observacoes: z.array(z.string().trim().min(1)).describe("Outras regras sobre equipe: participação em mais de uma proposta, carga horária, anuências"),
});
export type RegrasEquipe = z.infer<typeof EsquemaRegrasEquipe>;

const SISTEMA = [
  "Você lê editais de fomento e extrai só as regras sobre a composição da equipe da proposta.",
  "Use apenas o texto do edital e dos anexos. Se uma regra não aparece, marque nao_informado ou deixe o campo vazio; não presuma.",
  "Cite o item do edital no detalhe sempre que possível. Escreva em português, sem adjetivos de valor.",
].join("\n");

export async function extrairRegrasEquipe(documentos: Anexo[], chamar: ChamarModelo = chamarClaude): Promise<RegrasEquipe> {
  if (!documentos.length) throw new Error("O arquivo do edital não está disponível. Envie o PDF do edital novamente.");
  const r = await chamar({
    sistema: SISTEMA,
    instrucao: `Extraia as regras de composição da equipe. Categorias a avaliar, todas: ${Object.entries(CATEGORIAS).map(([k, v]) => `${k} (${v})`).join("; ")}.`,
    anexos: documentos,
    ferramenta: { nome: "registrar_regras_equipe", descricao: "Registra as regras de composição da equipe", esquema: esquemaJson(EsquemaRegrasEquipe) },
    maxTokens: 5000,
  });
  return EsquemaRegrasEquipe.parse(r.dados);
}

/** Situação de uma categoria; categoria ausente conta como não informada. */
export function situacaoDe(regras: RegrasEquipe | null, categoria: Categoria) {
  return regras?.categorias.find((c) => c.categoria === categoria)?.situacao ?? "nao_informado";
}
