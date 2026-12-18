import { NextResponse, type NextRequest } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { criarRoteiro } from "@/lib/editais/servico";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const corpo = (await request.json().catch(() => ({}))) as { ideia?: unknown };
    const ideia = typeof corpo.ideia === "string" ? corpo.ideia.slice(0, 4000) : null;
    return NextResponse.json({ minutaId: await criarRoteiro(r.sessao.db, id, ideia) });
  } catch (e) {
    return respostaDeErro(e);
  }
}
