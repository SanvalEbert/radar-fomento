import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { lerOportunidade } from "@/lib/radar/selecionar";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    return NextResponse.json({ editalId: await lerOportunidade(r.sessao.db, id, r.sessao.user.email ?? null) });
  } catch (e) {
    return respostaDeErro(e);
  }
}
