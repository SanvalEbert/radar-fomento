import type { SupabaseClient } from "@supabase/supabase-js";
import type { Anexo } from "@/lib/ia/modelo";
import { extrairTexto } from "@/lib/documentos/texto";
import { baixar, decodificarHtml, ehPdf, htmlParaTexto, type Buscar } from "@/lib/radar/pagina";
import { guardarArquivo } from "./servico";

/** Formatos de anexo que o sistema guarda; os legados (.doc, .xls, .odt) ficam guardados, mas não são lidos. */
const EXTENSOES = /\.(pdf|docx?|xlsx?|odt|ods)(\?|#|$)/i;
const PARECE_ANEXO = /anexo|formul[aá]rio|modelo|template|termo|declara[cç][aã]o|plano de trabalho|or[cç]amento|planilha|roteiro|carta|proposta institucional|instru[cç][oõ]es/i;
const NAO_E_ANEXO = /resultado|errata|retifica|faq|perguntas|recurso|homologa|prorroga|comunicado|portaria|norma|tabela de valores/i;
export const MAXIMO_ANEXOS = 8;

/** Escolhe, entre os links da página da chamada, os que parecem anexos do edital (formulários, modelos, termos). */
export function escolherAnexos(links: Map<string, string>, urlsDoEdital: string[] = []): { url: string; nome: string }[] {
  const ignorar = new Set(urlsDoEdital);
  const vistos = new Set<string>();
  const escolhidos: { url: string; nome: string }[] = [];
  for (const [url, texto] of links) {
    if (!EXTENSOES.test(url) || ignorar.has(url)) continue;
    const alvo = `${texto} ${decodeURIComponent(url.split("/").pop() ?? "")}`;
    if (!PARECE_ANEXO.test(alvo) || NAO_E_ANEXO.test(alvo)) continue;
    const chave = url.replace(/[?#].*$/, "").toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    escolhidos.push({ url, nome: nomeDoArquivo(url, texto) });
    if (escolhidos.length >= MAXIMO_ANEXOS) break;
  }
  return escolhidos;
}

function nomeDoArquivo(url: string, texto: string) {
  const arquivo = decodeURIComponent(url.replace(/[?#].*$/, "").split("/").pop() ?? "anexo");
  const ext = arquivo.match(/\.\w+$/)?.[0] ?? "";
  const base = texto.trim() ? texto.trim().slice(0, 90) : arquivo.replace(/\.\w+$/, "");
  return base.toLowerCase().endsWith(ext.toLowerCase()) ? base : `${base}${ext}`;
}

/** Converte um anexo em conteúdo para o modelo. PDFs grandes vão como texto, para caber no pedido. */
export async function conteudoDoAnexo(nome: string, bytes: Uint8Array): Promise<Anexo | null> {
  const ext = nome.toLowerCase().match(/\.(\w+)$/)?.[1] ?? "";
  if (ext === "pdf" || ehPdf("", bytes)) {
    if (bytes.byteLength <= 4 * 1024 * 1024) return { tipo: "pdf", base64: Buffer.from(bytes).toString("base64"), titulo: nome };
    const texto = (await extrairTexto("pdf", bytes)).slice(0, 120_000);
    return texto.trim() ? { tipo: "texto", texto, titulo: nome } : null;
  }
  if (ext === "docx") {
    const texto = await extrairTexto("docx", bytes);
    return texto.trim() ? { tipo: "texto", texto: texto.slice(0, 120_000), titulo: nome } : null;
  }
  if (ext === "xlsx") {
    const texto = await textoDaPlanilha(bytes);
    return texto.trim() ? { tipo: "texto", texto: texto.slice(0, 120_000), titulo: nome } : null;
  }
  if (ext === "txt") return { tipo: "texto", texto: new TextDecoder().decode(bytes).slice(0, 120_000), titulo: nome };
  return null;
}

async function textoDaPlanilha(bytes: Uint8Array) {
  const ExcelJS = (await import("exceljs")).default;
  const livro = new ExcelJS.Workbook();
  await livro.xlsx.load(Buffer.from(bytes) as unknown as ArrayBuffer);
  const linhas: string[] = [];
  livro.eachSheet((aba) => {
    linhas.push(`# Aba: ${aba.name}`);
    aba.eachRow((linha) => {
      const valores = (linha.values as unknown[]).slice(1).map((v) => {
        if (v && typeof v === "object") return "text" in v ? String((v as { text: unknown }).text) : "result" in v ? String((v as { result: unknown }).result) : "";
        return v == null ? "" : String(v);
      });
      if (valores.some((v) => v.trim())) linhas.push(valores.join(" | "));
    });
  });
  return linhas.join("\n");
}

export interface ResultadoAnexos { encontrados: number; guardados: string[]; falhas: string[] }

async function registrar(db: SupabaseClient, editalId: string, nome: string, bytes: Uint8Array, origem: string | null, enviadoPor: string | null) {
  const doc = await guardarArquivo(db, nome, bytes, "anexo", enviadoPor);
  const { error } = await db.from("edital_anexos").upsert({ edital_id: editalId, documento_id: doc.id, nome, origem_url: origem }, { onConflict: "edital_id,documento_id" });
  if (error) throw new Error(`Registro do anexo: ${error.message}`);
}

/** Procura os anexos na página de origem do edital e guarda os que encontrar. Falhas de um anexo não param os demais. */
export async function buscarAnexos(db: SupabaseClient, editalId: string, enviadoPor: string | null, buscar?: Buscar): Promise<ResultadoAnexos> {
  const { data: e, error } = await db.from("editais").select("url_fonte, documentos(nome_arquivo)").eq("id", editalId).single();
  if (error || !e) throw new Error("Edital não encontrado.");
  if (!e.url_fonte) throw new Error("Este edital foi enviado como arquivo e não tem página de origem. Envie os anexos manualmente.");
  const pagina = await baixar(e.url_fonte as string, buscar);
  if (ehPdf(pagina.tipo, pagina.bytes)) return { encontrados: 0, guardados: [], falhas: [] };
  const { links } = htmlParaTexto(decodificarHtml(pagina.bytes, pagina.tipo), pagina.urlFinal);
  const nomeEdital = ((e.documentos as unknown as { nome_arquivo?: string } | null)?.nome_arquivo ?? "").toLowerCase();
  const urlsDoEdital = [...links.keys()].filter((u) => nomeEdital && decodeURIComponent(u).toLowerCase().includes(nomeEdital.replace(/\.pdf$/, "")));
  const candidatos = escolherAnexos(links, urlsDoEdital);
  const resultado: ResultadoAnexos = { encontrados: candidatos.length, guardados: [], falhas: [] };
  for (const c of candidatos) {
    try {
      const arq = await baixar(c.url, buscar);
      if (/text\/html/i.test(arq.tipo)) throw new Error("o link abriu uma página, não um arquivo");
      await registrar(db, editalId, c.nome, arq.bytes, c.url, enviadoPor);
      resultado.guardados.push(c.nome);
    } catch (err) {
      resultado.falhas.push(`${c.nome}: ${(err as Error).message}`);
    }
  }
  return resultado;
}

/** Anexo enviado pela pessoa (quando o portal exige login ou o arquivo não está na página). */
export async function enviarAnexo(db: SupabaseClient, editalId: string, arquivo: { nome: string; bytes: Uint8Array }, enviadoPor: string | null) {
  if (arquivo.bytes.byteLength > 20 * 1024 * 1024) throw new Error("Arquivo acima de 20 MB.");
  if (!EXTENSOES.test(arquivo.nome) && !/\.txt$/i.test(arquivo.nome)) throw new Error("Envie o anexo em PDF, Word, Excel ou texto.");
  await registrar(db, editalId, arquivo.nome, arquivo.bytes, null, enviadoPor);
}

/** Baixa do armazenamento os arquivos do edital (texto principal e anexos) prontos para o modelo. */
export async function documentosDoEdital(db: SupabaseClient, editalId: string) {
  const { data: e } = await db.from("editais").select("documentos(nome_arquivo, storage_path)").eq("id", editalId).single();
  const { data: anexos } = await db.from("edital_anexos").select("nome, documentos(storage_path)").eq("edital_id", editalId).order("criado_em");
  const lista: { nome: string; caminho: string; principal: boolean }[] = [];
  const principal = e?.documentos as unknown as { nome_arquivo: string; storage_path: string } | null;
  if (principal?.storage_path) lista.push({ nome: `EDITAL - ${principal.nome_arquivo}`, caminho: principal.storage_path, principal: true });
  for (const a of anexos ?? []) {
    const d = a.documentos as unknown as { storage_path: string } | null;
    if (d?.storage_path) lista.push({ nome: `ANEXO - ${a.nome}`, caminho: d.storage_path, principal: false });
  }
  const conteudos: Anexo[] = [];
  const naoLidos: string[] = [];
  for (const item of lista) {
    const { data: blob, error } = await db.storage.from("documentos").download(item.caminho);
    if (error || !blob) { naoLidos.push(item.nome); continue; }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const extensao = item.caminho.match(/\.\w+$/)?.[0] ?? "";
    const c = await conteudoDoAnexo(item.nome.endsWith(extensao) ? item.nome : `${item.nome}${extensao}`, bytes).catch(() => null);
    if (c) conteudos.push(c); else naoLidos.push(item.nome);
  }
  return { conteudos, naoLidos, anexos: (anexos ?? []).map((a) => a.nome as string) };
}
