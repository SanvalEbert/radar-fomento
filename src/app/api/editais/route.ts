import { NextResponse, type NextRequest } from "next/server";
import { arquivoDoForm, exigirEditor, respostaDeErro } from "@/lib/api";
import { importarEdital } from "@/lib/editais/servico";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const arquivo = await arquivoDoForm(await request.formData());
    const { editalId, jaExistia } = await importarEdital(r.sessao.db, arquivo, r.sessao.user.email ?? null);
    return NextResponse.json({ editalId, jaExistia });
  } catch (e) {
    return respostaDeErro(e);
  }
}
