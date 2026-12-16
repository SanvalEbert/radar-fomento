import type { SupabaseClient } from "@supabase/supabase-js";

export interface Aviso { chave: string; titulo: string; linhas: string[] }

const DIAS_AVISO = [7, 3, 1];
const TRIAGEM_DESTAQUE = 0.5;

function diasEntre(de: string, ate: string) {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
}

/** Monta os avisos do dia: prazos de submissão a 7, 3 e 1 dia e chamadas novas com triagem alta. */
export async function montarAvisos(db: SupabaseClient, hoje: string, baseUrl: string): Promise<Aviso[]> {
  const avisos: Aviso[] = [];
  const { data: editais } = await db
    .from("editais")
    .select("id, titulo, prazo_submissao, status")
    .not("prazo_submissao", "is", null)
    .not("status", "in", "(descartado,encerrado,submetido)");
  for (const e of editais ?? []) {
    const dias = diasEntre(hoje, e.prazo_submissao as string);
    if (DIAS_AVISO.includes(dias)) {
      avisos.push({ chave: `prazo:${e.id}:${dias}`, titulo: `Faltam ${dias} ${dias === 1 ? "dia" : "dias"} para a submissão`, linhas: [`${e.titulo}`, `${baseUrl}/editais/${e.id}`] });
    }
  }
  const { data: novas } = await db
    .from("oportunidades")
    .select("id, titulo, agencia, prazo, triagem, primeira_coleta")
    .eq("status", "nova")
    .gte("triagem", TRIAGEM_DESTAQUE)
    .gte("primeira_coleta", `${hoje}T00:00:00-03:00`)
    .order("triagem", { ascending: false });
  if (novas?.length) {
    avisos.push({
      chave: `novas:${hoje}`,
      titulo: `${novas.length} ${novas.length === 1 ? "chamada nova" : "chamadas novas"} com aderência às áreas da base`,
      linhas: [...novas.map((n) => `${n.agencia} · ${n.titulo}${n.prazo ? ` · prazo ${n.prazo.split("-").reverse().join("/")}` : ""}`), `${baseUrl}/radar`],
    });
  }
  return avisos;
}

export type EnviarEmail = (msg: { para: string[]; assunto: string; texto: string }) => Promise<{ enviado: boolean; motivo?: string }>;

/** Envio pelo Resend, se RESEND_API_KEY e ALERTAS_REMETENTE estiverem configurados. */
export const enviarPorResend: EnviarEmail = async ({ para, assunto, texto }) => {
  const chave = process.env.RESEND_API_KEY;
  const remetente = process.env.ALERTAS_REMETENTE;
  if (!chave || !remetente) return { enviado: false, motivo: "E-mail não configurado (RESEND_API_KEY e ALERTAS_REMETENTE)." };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
    body: JSON.stringify({ from: remetente, to: para, subject: assunto, text: texto }),
  });
  return r.ok ? { enviado: true } : { enviado: false, motivo: `Resend respondeu ${r.status}: ${await r.text()}` };
};

export function compor(avisos: Aviso[]) {
  const assunto = avisos.length === 1 ? `Radar de Fomento · ${avisos[0]!.titulo}` : `Radar de Fomento · ${avisos.length} avisos`;
  const texto = avisos.map((a) => [a.titulo.toUpperCase(), ...a.linhas.map((l) => `  ${l}`)].join("\n")).join("\n\n") + "\n\nEnviado pelo Radar de Fomento · Universidade SENAI CIMATEC";
  return { assunto, texto };
}

/** Envia os avisos que ainda não foram enviados, em um único e-mail, e registra cada um para não repetir. */
export async function enviarAvisos(db: SupabaseClient, avisos: Aviso[], enviar: EnviarEmail = enviarPorResend) {
  if (!avisos.length) return { enviados: 0, motivo: "Nenhum aviso hoje." };
  const { data: ja } = await db.from("alertas_enviados").select("chave").in("chave", avisos.map((a) => a.chave));
  const pendentes = avisos.filter((a) => !(ja ?? []).some((j) => j.chave === a.chave));
  if (!pendentes.length) return { enviados: 0, motivo: "Avisos de hoje já enviados." };
  const { data: membros } = await db.from("membros").select("email").eq("papel", "editor");
  const para = (membros ?? []).map((m) => m.email as string);
  if (!para.length) return { enviados: 0, motivo: "Nenhum editor cadastrado." };
  const r = await enviar({ para, ...compor(pendentes) });
  if (!r.enviado) return { enviados: 0, motivo: r.motivo };
  await db.from("alertas_enviados").insert(pendentes.map((a) => ({ chave: a.chave, destinatarios: para })));
  return { enviados: pendentes.length };
}
