import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { coletarTodas } from "@/lib/radar/coletar";
import { supabaseServico } from "@/lib/supabase/servico";
import { decidirVarredura } from "@/lib/radar/varredura";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Qualquer conta pode pedir a varredura. As chamadas são públicas e a coleta é compartilhada:
 * se houve varredura nas últimas 6 horas, a conta recebe o resultado dela, sem nova busca.
 * O administrador pode forçar uma nova varredura a qualquer momento.
 */
export async function POST() {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const servico = supabaseServico();
    const { data: ultima } = await servico.from("coletas").select("iniciada_em, terminada_em").order("iniciada_em", { ascending: false }).limit(1).maybeSingle();
    const decisao = decidirVarredura(ultima, r.sessao.admin, new Date());
    if (decisao.acao !== "coletar") return NextResponse.json(decisao);
    const c = await coletarTodas(r.sessao.admin ? r.sessao.db : servico, "manual");
    return NextResponse.json({ acao: "coletar", novas: c.novas, atualizadas: c.atualizadas, fontes_com_erro: c.fontes_com_erro });
  } catch (e) {
    return respostaDeErro(e);
  }
}
