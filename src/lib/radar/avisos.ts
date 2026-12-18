import type { SupabaseClient } from "@supabase/supabase-js";
import { triagemPessoal } from "./triagem";

export interface Aviso { chave: string; titulo: string; linhas: string[] }
export interface AvisosDaConta { donoId: string; email: string; avisos: Aviso[] }

const DIAS_AVISO = [7, 3, 1];
const TRIAGEM_DESTAQUE = 0.5;

function diasEntre(de: string, ate: string) {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
}

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Avisos do dia, separados por conta (roda com a chave de serviço, na rotina agendada):
 * prazos de submissão dos editais da conta a 7, 3 e 1 dia e chamadas novas com triagem alta pela base da própria conta.
 */
export async function montarAvisos(db: SupabaseClient, hoje: string, baseUrl: string): Promise<AvisosDaConta[]> {
  const amanha = new Date(Date.parse(`${hoje}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const [{ data: perfis }, { data: editais }, { data: novas }, { data: notas }, { data: situacoes }, { data: tarefas }] = await Promise.all([
    db.from("perfis").select("id, email, fontes_desligadas"),
    db.from("editais").select("id, dono_id, titulo, prazo_submissao, prazo_confirmado, status").not("status", "in", "(descartado,encerrado,submetido)"),
    db.from("oportunidades").select("id, fonte_id, titulo, agencia, prazo, areas_triagem").gte("primeira_coleta", `${hoje}T00:00:00-03:00`),
    db.from("pesquisador_competencias").select("dono_id, area_id, pesquisador_id").gte("score", 2),
    db.from("oportunidade_usuario").select("dono_id, oportunidade_id, status").eq("status", "descartada"),
    db.from("edital_tarefas").select("id, dono_id, edital_id, titulo, responsavel, data").eq("concluida", false).gte("data", hoje).lte("data", amanha).order("data"),
  ]);
  const tituloEdital = new Map((editais ?? []).map((e) => [e.id as string, e.titulo as string]));

  const cobertura = new Map<string, Map<number, Set<string>>>();
  for (const n of notas ?? []) {
    const porArea = cobertura.get(n.dono_id) ?? new Map<number, Set<string>>();
    porArea.set(n.area_id, (porArea.get(n.area_id) ?? new Set()).add(n.pesquisador_id));
    cobertura.set(n.dono_id, porArea);
  }
  const descartadas = new Set((situacoes ?? []).map((s) => `${s.dono_id}:${s.oportunidade_id}`));

  return (perfis ?? []).map((p) => {
    const avisos: Aviso[] = [];
    for (const e of (editais ?? []).filter((x) => x.dono_id === p.id)) {
      // O prazo confirmado pela pessoa prevalece sobre o lido do edital.
      const prazo = (e.prazo_confirmado ?? e.prazo_submissao) as string | null;
      if (!prazo) continue;
      const dias = diasEntre(hoje, prazo);
      if (DIAS_AVISO.includes(dias)) {
        avisos.push({ chave: `${p.id}:prazo:${e.id}:${dias}`, titulo: `Faltam ${dias} ${dias === 1 ? "dia" : "dias"} para a submissão`, linhas: [`${e.titulo}`, `${baseUrl}/editais/${e.id}`] });
      }
    }
    const minhasTarefas = (tarefas ?? []).filter((t) => t.dono_id === p.id && tituloEdital.has(t.edital_id as string));
    if (minhasTarefas.length) {
      avisos.push({
        chave: `${p.id}:tarefas:${hoje}:${minhasTarefas.map((t) => t.id).join(",")}`,
        titulo: `${minhasTarefas.length} ${minhasTarefas.length === 1 ? "tarefa" : "tarefas"} do cronograma para hoje ou amanhã`,
        linhas: minhasTarefas.map((t) => `${t.data === hoje ? "Hoje" : "Amanhã"} · ${t.titulo}${t.responsavel ? ` (${t.responsavel})` : ""} · ${tituloEdital.get(t.edital_id as string)} · ${baseUrl}/editais/${t.edital_id}?etapa=cronograma`),
      });
    }
    const desligadas = new Set((p.fontes_desligadas ?? []) as number[]);
    const minhaCobertura = new Map([...(cobertura.get(p.id) ?? new Map<number, Set<string>>()).entries()].map(([a, s]) => [a, s.size]));
    const destaque = (novas ?? [])
      .filter((o) => !desligadas.has(o.fonte_id) && !descartadas.has(`${p.id}:${o.id}`))
      .map((o) => ({ ...o, nota: triagemPessoal((o.areas_triagem ?? []) as { area_id: number; termos: string[] }[], minhaCobertura) }))
      .filter((o) => o.nota >= TRIAGEM_DESTAQUE)
      .sort((a, b) => b.nota - a.nota);
    if (destaque.length) {
      avisos.push({
        chave: `${p.id}:novas:${hoje}`,
        titulo: `${destaque.length} ${destaque.length === 1 ? "chamada nova" : "chamadas novas"} com aderência à sua base`,
        linhas: [...destaque.map((o) => `${o.agencia} · ${o.titulo}${o.prazo ? ` · prazo ${dataBr(o.prazo)}` : ""}`), `${baseUrl}/radar`],
      });
    }
    return { donoId: p.id as string, email: p.email as string, avisos };
  }).filter((c) => c.avisos.length);
}

export type EnviarEmail = (msg: { para: string[]; assunto: string; texto: string }) => Promise<{ enviado: boolean; motivo?: string }>;

/** Envio pelo Gmail (SMTP com senha de app), se SMTP_USUARIO e SMTP_SENHA estiverem configurados. */
export const enviarPorGmail: EnviarEmail = async ({ para, assunto, texto }) => {
  const usuario = process.env.SMTP_USUARIO?.trim();
  const senha = process.env.SMTP_SENHA?.replace(/\s+/g, "");
  if (!usuario || !senha) return { enviado: false, motivo: "E-mail não configurado (SMTP_USUARIO e SMTP_SENHA)." };
  const { createTransport } = await import("nodemailer");
  const transporte = createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port: 465, secure: true, auth: { user: usuario, pass: senha } });
  try {
    await transporte.sendMail({ from: `"Radar de Fomento" <${usuario}>`, to: para, subject: assunto, text: texto });
    return { enviado: true };
  } catch (e) {
    return { enviado: false, motivo: `O servidor de e-mail recusou o envio: ${(e as Error).message}` };
  }
};

/** Usa o Gmail quando configurado; senão, o Resend. */
export const enviarEmailPadrao: EnviarEmail = (msg) =>
  process.env.SMTP_USUARIO ? enviarPorGmail(msg) : enviarPorResend(msg);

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
  const texto = avisos.map((a) => [a.titulo.toUpperCase(), ...a.linhas.map((l) => `  ${l}`)].join("\n")).join("\n\n")
    + "\n\nVocê recebe este aviso porque tem uma conta no Radar de Fomento. Para mudar as fontes acompanhadas, acesse Meu perfil e radar.";
  return { assunto, texto };
}

/** Envia a cada conta um único e-mail com os avisos que ela ainda não recebeu, e registra para não repetir. */
export async function enviarAvisos(db: SupabaseClient, contas: AvisosDaConta[], enviar: EnviarEmail = enviarEmailPadrao) {
  if (!contas.length) return { enviados: 0, contas: 0, motivo: "Nenhum aviso hoje." };
  const chaves = contas.flatMap((c) => c.avisos.map((a) => a.chave));
  const { data: ja } = await db.from("alertas_enviados").select("chave").in("chave", chaves);
  const jaEnviadas = new Set((ja ?? []).map((j) => j.chave as string));
  let enviados = 0, contasAvisadas = 0;
  let motivo: string | undefined;
  for (const c of contas) {
    const pendentes = c.avisos.filter((a) => !jaEnviadas.has(a.chave));
    if (!pendentes.length) continue;
    const r = await enviar({ para: [c.email], ...compor(pendentes) });
    if (!r.enviado) { motivo = r.motivo; continue; }
    await db.from("alertas_enviados").insert(pendentes.map((a) => ({ chave: a.chave, destinatarios: [c.email], dono_id: c.donoId })));
    enviados += pendentes.length;
    contasAvisadas++;
  }
  return { enviados, contas: contasAvisadas, ...(motivo ? { motivo } : {}) };
}
