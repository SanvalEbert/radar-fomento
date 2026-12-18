import { NextResponse, type NextRequest } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";

const PERMITIDAS = ["em_analise", "minuta_em_preparo", "submetido", "descartado", "encerrado"] as const;

/** Muda a situação do edital (ex.: Submetido após o envio na plataforma da agência). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const { status } = (await request.json()) as { status?: string };
    if (!PERMITIDAS.includes(status as (typeof PERMITIDAS)[number])) return NextResponse.json({ erro: "Situação inválida." }, { status: 400 });
    const { data, error } = await r.sessao.db.from("editais").update({ status }).eq("id", id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return NextResponse.json({ erro: "Edital não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaDeErro(e);
  }
}
