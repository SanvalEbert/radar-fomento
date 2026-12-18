import { NextResponse, type NextRequest } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { atualizarTarefa } from "@/lib/cronograma/servico";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ tarefaId: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { tarefaId } = await params;
    await atualizarTarefa(r.sessao.db, tarefaId, await request.json());
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaDeErro(e);
  }
}
