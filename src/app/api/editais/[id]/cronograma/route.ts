import { NextResponse, type NextRequest } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { confirmarPrazo } from "@/lib/cronograma/servico";
import { hojeNaBahia } from "@/lib/cronograma/planejar";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const { prazo } = (await request.json()) as { prazo?: string };
    return NextResponse.json(await confirmarPrazo(r.sessao.db, id, String(prazo ?? ""), hojeNaBahia()));
  } catch (e) {
    return respostaDeErro(e);
  }
}
