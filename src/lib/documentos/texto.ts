import { extrairLattesId, normalizarOrcid, normalizarTexto } from "@/lib/normalizar";

export type TipoDocumento = "lattes_xml" | "pdf" | "docx" | "planilha" | "texto";

export function tipoPorNome(nome: string): TipoDocumento | null {
  const ext = nome.toLowerCase().split(".").pop() ?? "";
  if (ext === "xml" || ext === "zip") return "lattes_xml";
  if (ext === "pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (ext === "xlsx") return "planilha";
  if (ext === "txt" || ext === "md") return "texto";
  return null;
}

export async function extrairTexto(tipo: "pdf" | "docx" | "texto", dados: Uint8Array): Promise<string> {
  if (tipo === "texto") return new TextDecoder("utf-8").decode(dados);
  if (tipo === "pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(dados));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(dados) });
  return value;
}

export interface PesquisadorConhecido {
  id: string;
  nome_normalizado: string;
  lattes_id: string | null;
  orcid: string | null;
  email: string | null;
}

export type Identificacao =
  | { pesquisadorId: string; motivo: "lattes" | "orcid" | "email" | "nome" }
  | { pesquisadorId: null; motivo: "nenhum" | "ambiguo"; candidatos?: string[] };

/**
 * Descobre a quem pertence um documento, do sinal mais forte ao mais fraco:
 * identificador Lattes, ORCID, e-mail e, por último, o nome completo no texto.
 * Se o nome casar com mais de uma pessoa, não escolhe: pede revisão.
 */
export function identificarPesquisador(texto: string, pessoas: PesquisadorConhecido[]): Identificacao {
  const lattes = extrairLattesId(texto);
  if (lattes) {
    const p = pessoas.find((x) => x.lattes_id === lattes);
    if (p) return { pesquisadorId: p.id, motivo: "lattes" };
  }
  const orcid = normalizarOrcid(texto);
  if (orcid) {
    const p = pessoas.find((x) => x.orcid === orcid);
    if (p) return { pesquisadorId: p.id, motivo: "orcid" };
  }
  const emails = new Set((texto.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).map((e) => e.toLowerCase()));
  const porEmail = pessoas.find((x) => x.email && emails.has(x.email));
  if (porEmail) return { pesquisadorId: porEmail.id, motivo: "email" };

  const normal = ` ${normalizarTexto(texto)} `;
  const porNome = pessoas.filter((x) => x.nome_normalizado && normal.includes(` ${x.nome_normalizado} `));
  if (porNome.length === 1) return { pesquisadorId: porNome[0]!.id, motivo: "nome" };
  if (porNome.length > 1) return { pesquisadorId: null, motivo: "ambiguo", candidatos: porNome.map((p) => p.id) };
  return { pesquisadorId: null, motivo: "nenhum" };
}
