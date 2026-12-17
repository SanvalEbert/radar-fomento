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
    // A situação é de cada conta: descartar aqui não afeta o radar das outras pessoas.
    const { data: atual } = await r.sessao.db.from("oportunidade_usuario").select("edital_id").eq("oportunidade_id", id).maybeSingle();
    if (atual?.edital_id) throw new Error("Esta chamada já tem edital lido; abra o edital para seguir.");
    const { error } = await r.sessao.db.from("oportunidade_usuario").upsert({ oportunidade_id: id, status, atualizado_em: new Date().toISOString() }, { onConflict: "dono_id,oportunidade_id" });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaDeErro(e);
  }
}
