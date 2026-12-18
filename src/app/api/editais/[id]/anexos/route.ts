import { NextResponse, type NextRequest } from "next/server";
import { arquivoDoForm, exigirEditor, respostaDeErro } from "@/lib/api";
import { buscarAnexos, enviarAnexo } from "@/lib/editais/anexos";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Sem arquivo: procura os anexos na página de origem do edital. Com arquivo: guarda o anexo enviado. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      await enviarAnexo(r.sessao.db, id, await arquivoDoForm(await request.formData()), r.sessao.user.email ?? null);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json(await buscarAnexos(r.sessao.db, id, r.sessao.user.email ?? null));
  } catch (e) {
    return respostaDeErro(e);
  }
}
