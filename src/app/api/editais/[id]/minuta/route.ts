import { NextResponse, type NextRequest } from "next/server";
import { arquivoDoForm, exigirEditor, respostaDeErro } from "@/lib/api";
import { criarMinuta } from "@/lib/editais/servico";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const minutaId = await criarMinuta(r.sessao.db, id, await arquivoDoForm(await request.formData()), r.sessao.user.email ?? null);
    return NextResponse.json({ minutaId });
  } catch (e) {
    return respostaDeErro(e);
  }
}
