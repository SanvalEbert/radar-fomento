import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { exigirEditor, respostaDeErro } from "@/lib/api";

const Corpo = z.object({ status: z.enum(["nova", "descartada"]) });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const { status } = Corpo.parse(await request.json());
    const { error } = await r.sessao.db.from("oportunidades").update({ status }).eq("id", id).is("edital_id", null);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaDeErro(e);
  }
}
