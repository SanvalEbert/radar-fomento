import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { recalcularMatch } from "@/lib/editais/servico";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    return NextResponse.json({ candidatos: await recalcularMatch(r.sessao.db, id) });
  } catch (e) {
    return respostaDeErro(e);
  }
}
