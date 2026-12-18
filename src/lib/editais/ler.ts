import { chamarClaude, type Anexo, type ChamarModelo } from "@/lib/ia/modelo";
import { EsquemaEdital, esquemaJson, type Edital } from "./esquema";

export interface AreaTaxonomia { id: number; nome: string; escopo: string | null }

export const SISTEMA_LEITOR = [
  "Você lê editais e chamadas de fomento à pesquisa para grupos de pesquisa de instituições brasileiras.",
  "Extraia somente o que está escrito no documento. Quando uma informação não aparecer, use null ou lista vazia. Nunca invente datas, valores ou requisitos.",
  "Datas no formato AAAA-MM-DD. Valores em número, sem símbolo de moeda.",
  "Escreva os campos de texto em português, com as palavras do edital sempre que possível.",
  "Em areas_relacionadas, use apenas os ids da taxonomia fornecida e explique o motivo em uma frase.",
].join("\n");

export function instrucaoLeitor(areas: AreaTaxonomia[]) {
  const taxonomia = areas.map((a) => `${a.id} · ${a.nome}${a.escopo ? ` (${a.escopo})` : ""}`).join("\n");
  return `Leia o edital anexado e preencha todos os campos do esquema registrar_edital.\n\nTaxonomia de competências da instituição (id · nome):\n${taxonomia}`;
}

export interface EditalLido extends Edital {
  prazo_submissao: string | null;
  modelo: string;
}

/** Normaliza o que o modelo devolveu: valida, descarta áreas fora da taxonomia e deduz o prazo de submissão. */
export function posProcessar(bruto: unknown, idsValidos: Set<number>): Omit<EditalLido, "modelo"> {
  const edital = EsquemaEdital.parse(bruto);
  const porArea = new Map<number, Edital["areas_relacionadas"][number]>();
  for (const a of edital.areas_relacionadas) {
    if (!idsValidos.has(a.area_id)) continue;
    const atual = porArea.get(a.area_id);
    if (!atual || a.peso > atual.peso) porArea.set(a.area_id, a);
  }
  const marcos = [...edital.cronograma].sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999"));
  const submissao = marcos.find((m) => m.tipo === "submissao");
  return {
    ...edital,
    areas_relacionadas: [...porArea.values()].sort((a, b) => b.peso - a.peso),
    cronograma: marcos,
    prazo_submissao: submissao?.data_fim ?? submissao?.data ?? null,
  };
}

export async function lerEdital(anexo: Anexo, areas: AreaTaxonomia[], chamar: ChamarModelo = chamarClaude): Promise<EditalLido> {
  const { dados, modelo } = await chamar({
    sistema: SISTEMA_LEITOR,
    instrucao: instrucaoLeitor(areas),
    anexos: [anexo],
    ferramenta: { nome: "registrar_edital", descricao: "Registra os dados estruturados do edital", esquema: esquemaJson(EsquemaEdital) },
  });
  return { ...posProcessar(dados, new Set(areas.map((a) => a.id))), modelo };
}
