import { NextResponse, type NextRequest } from "next/server";
import { supabaseServico } from "@/lib/supabase/servico";
import { coletarTodas, hojeBahia } from "@/lib/radar/coletar";
import { enviarAvisos, montarAvisos } from "@/lib/radar/avisos";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Chamada pela Vercel todo dia (vercel.json). Protegida pelo segredo CRON_SECRET. */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  try {
    const db = supabaseServico();
    const coleta = await coletarTodas(db, "agendada");
    const avisos = await montarAvisos(db, hojeBahia(), request.nextUrl.origin);
    const envio = await enviarAvisos(db, avisos);
    return NextResponse.json({ coleta: { novas: coleta.novas, atualizadas: coleta.atualizadas, fontes_com_erro: coleta.fontes_com_erro }, avisos: avisos.length, envio });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: (e as Error).message }, { status: 500 });
  }
}
