import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { exigirEditor, respostaDeErro } from "@/lib/api";

const Corpo = z.object({ pesquisadorId: z.string().uuid(), avaliacao: z.enum(["correta", "incorreta"]).nullable() });

/** Registra se a indicação do match foi correta: alimenta o conjunto de referência da avaliação. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const corpo = Corpo.parse(await request.json());
    const { error } = await r.sessao.db.from("edital_candidatos").update({ avaliacao_humana: corpo.avaliacao }).eq("edital_id", id).eq("pesquisador_id", corpo.pesquisadorId);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaDeErro(e);
  }
}
