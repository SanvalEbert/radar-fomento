import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { coletarTodas } from "@/lib/radar/coletar";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST() {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const c = await coletarTodas(r.sessao.db, "manual");
    return NextResponse.json({ novas: c.novas, atualizadas: c.atualizadas, fontes_com_erro: c.fontes_com_erro });
  } catch (e) {
    return respostaDeErro(e);
  }
}
