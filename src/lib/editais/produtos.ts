import { z } from "zod";
import { chamarClaude, type Anexo, type ChamarModelo } from "@/lib/ia/modelo";
import { esquemaJson } from "@/lib/editais/esquema";

export const TIPOS_PRODUTO = {
  artigo_cientifico: "Artigo científico",
  relatorio_tecnico: "Relatório técnico",
  base_de_dados: "Base de dados",
  software_plataforma: "Software ou plataforma",
  metodologia_indicador: "Metodologia ou indicador",
  material_didatico: "Material didático",
  curso_formacao: "Curso ou formação",
  evento_divulgacao: "Evento ou divulgação",
  politica_publica: "Subsídio a política pública",
  patente_registro: "Patente ou registro",
  outro: "Outro",
} as const;
export type TipoProduto = keyof typeof TIPOS_PRODUTO;

export const EXIGENCIA = {
  obrigatorio: "Exigido pelo edital",
  esperado: "Resultado esperado",
  possivel: "Desdobramento possível",
} as const;

export const EsquemaProdutos = z.object({
  produtos: z.array(z.object({
    produto: z.string().trim().min(1).describe("Nome curto do produto"),
    tipo: z.enum(Object.keys(TIPOS_PRODUTO) as [TipoProduto, ...TipoProduto[]]),
    exigencia: z.enum(["obrigatorio", "esperado", "possivel"]).describe("obrigatorio: o edital exige como entrega; esperado: está entre os resultados esperados ou critérios; possivel: desdobramento compatível com o objeto e as linhas do edital"),
    descricao: z.string().trim().min(1).describe("O que é o produto e como se relaciona com o objeto do edital, em até 2 frases"),
    base_no_edital: z.string().trim().describe("Item, linha temática ou critério do edital que sustenta o produto; vazio se for desdobramento sem item específico"),
    competencias: z.array(z.string().trim().min(1)).describe("Competências e perfis necessários para desenvolver o produto"),
    areas: z.array(z.string().trim().min(1)).describe("Áreas da taxonomia, escritas exatamente como na lista dada, relacionadas ao produto; vazio se nenhuma se aplica"),
    publico: z.string().trim().describe("Quem usa ou se beneficia do produto"),
    parceiros: z.string().trim().describe("Atores externos à equipe que o produto envolve (escolas, secretarias, comunidades, empresas); vazio se nenhum"),
  })).min(1),
  observacoes: z.array(z.string().trim().min(1)).describe("Regras do edital sobre produtos: propriedade intelectual, acesso aberto, divulgação, prestação de contas"),
});
export type Produtos = z.infer<typeof EsquemaProdutos>;

const SISTEMA = [
  "Você analisa editais de fomento à pesquisa e identifica os produtos que um projeto submetido a eles pode gerar.",
  "Separe o que o edital exige como entrega, o que ele lista como resultado esperado e o que é desdobramento compatível com o objeto e as linhas temáticas.",
  "Use apenas o texto do edital e dos anexos para as exigências e resultados esperados; os desdobramentos devem decorrer diretamente do objeto do edital.",
  "Liste de 5 a 12 produtos, sem repetir o mesmo produto com nomes diferentes. Cite o item do edital sempre que houver.",
  "Escreva em português, em linguagem técnica e impessoal, sem adjetivos de valor e sem superlativos.",
].join("\n");

export async function extrairProdutos(documentos: Anexo[], areas: string[], chamar: ChamarModelo = chamarClaude): Promise<Produtos> {
  if (!documentos.length) throw new Error("O arquivo do edital não está disponível. Envie o PDF do edital novamente.");
  const r = await chamar({
    sistema: SISTEMA,
    instrucao: `Identifique os produtos da pesquisa. Áreas da taxonomia disponíveis (use exatamente estes nomes no campo areas): ${areas.join("; ")}.`,
    anexos: documentos,
    ferramenta: { nome: "registrar_produtos", descricao: "Registra os produtos que a pesquisa pode gerar", esquema: esquemaJson(EsquemaProdutos) },
    maxTokens: 6000,
  });
  return EsquemaProdutos.parse(r.dados);
}
