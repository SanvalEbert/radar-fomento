import { mensagemAmigavel } from "@/lib/mensagens";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChamarModelo } from "@/lib/ia/modelo";
import { chamarClaude } from "@/lib/ia/modelo";
import { analisarProdutos, analisarRegrasEquipe, importarEdital } from "@/lib/editais/servico";
import { buscarAnexos } from "@/lib/editais/anexos";
import { baixar, decodificarHtml, ehPdf, htmlParaTexto, type Buscar } from "./pagina";

/** Entre os PDFs de uma página, escolhe o que mais parece ser o edital (e não um anexo ou resultado). */
export function escolherPdf(pdfs: { url: string; texto: string }[]): string | null {
  if (!pdfs.length) return null;
  const nota = (p: { url: string; texto: string }) => {
    const t = `${p.texto} ${decodeURIComponent(p.url)}`.toLowerCase();
    let n = 0;
    if (/edital|chamada|regulamento|sele[cç][aã]o p[uú]blica/.test(t)) n += 3;
    if (/anexo|resultado|errata|retifica|formul[aá]rio|modelo|faq|perguntas/.test(t)) n -= 4;
    return n;
  };
  return [...pdfs].sort((a, b) => nota(b) - nota(a))[0]!.url;
}

/**
 * Lê o edital de uma oportunidade do radar: baixa o PDF da chamada (ou o texto da página, se não houver PDF)
 * e passa pelo mesmo leitor e match da fase 2.
 */
export async function lerOportunidade(
  db: SupabaseClient,
  oportunidadeId: string,
  enviadoPor: string | null,
  deps: { buscar?: Buscar; chamar?: ChamarModelo } = {},
): Promise<string> {
  const { data: op, error } = await db.from("oportunidades").select("id, url, titulo").eq("id", oportunidadeId).single();
  if (error || !op) throw new Error("Oportunidade não encontrada.");
  // A situação da chamada é de cada conta (oportunidade_usuario); a chamada em si é comum a todos.
  const { data: minha } = await db.from("oportunidade_usuario").select("edital_id").eq("oportunidade_id", op.id).maybeSingle();
  if (minha?.edital_id) return minha.edital_id as string;
  const marcar = (dados: Record<string, unknown>) =>
    db.from("oportunidade_usuario").upsert({ oportunidade_id: op.id, ...dados, atualizado_em: new Date().toISOString() }, { onConflict: "dono_id,oportunidade_id" });
  await marcar({ status: "selecionada", mensagem: null });
  try {
    const pagina = await baixar(op.url, deps.buscar);
    let arquivo: { nome: string; bytes: Uint8Array };
    if (ehPdf(pagina.tipo, pagina.bytes)) {
      arquivo = { nome: "edital.pdf", bytes: pagina.bytes };
    } else {
      const texto = htmlParaTexto(decodificarHtml(pagina.bytes, pagina.tipo), pagina.urlFinal);
      const pdf = escolherPdf(texto.pdfs);
      if (pdf) {
        const doc = await baixar(pdf, deps.buscar);
        if (!ehPdf(doc.tipo, doc.bytes)) throw new Error("O link do edital não devolveu um PDF.");
        arquivo = { nome: decodeURIComponent(pdf.split("/").pop() ?? "edital.pdf").slice(-80), bytes: doc.bytes };
      } else {
        arquivo = { nome: "pagina-da-chamada.txt", bytes: new TextEncoder().encode(`${op.titulo}\n${op.url}\n\n${texto.texto}`) };
      }
    }
    const { editalId } = await importarEdital(db, arquivo, enviadoPor, deps.chamar ?? chamarClaude);
    await db.from("editais").update({ url_fonte: op.url }).eq("id", editalId);
    // Anexos (formulários, modelos, termos) alimentam a minuta-roteiro; uma falha aqui não impede a leitura.
    await buscarAnexos(db, editalId, enviadoPor, deps.buscar).catch((e) => console.warn("Anexos não buscados:", (e as Error).message));
    // Regras de equipe (tamanho, estudantes, empresas) para montar o time; falha aqui não impede a leitura.
    // Regras de equipe e produtos em paralelo, para caber no tempo da função.
    await Promise.all([
      analisarRegrasEquipe(db, editalId, deps.chamar).catch((e) => console.warn("Regras de equipe não lidas:", (e as Error).message)),
      analisarProdutos(db, editalId, deps.chamar).catch((e) => console.warn("Produtos não identificados:", (e as Error).message)),
    ]);
    await marcar({ status: "lida", edital_id: editalId, mensagem: null });
    return editalId;
  } catch (e) {
    await marcar({ status: "nova", mensagem: `Não foi possível ler: ${mensagemAmigavel(e)} Envie o PDF manualmente em Editais.` });
    throw e;
  }
}
