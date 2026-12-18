import type { SupabaseClient } from "@supabase/supabase-js";
import { planejar } from "./planejar";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Confirma o prazo de submissão e monta o plano interno de trás para frente.
 * Tarefas já concluídas são mantidas; as abertas são refeitas a partir do novo prazo.
 */
export async function confirmarPrazo(db: SupabaseClient, editalId: string, prazo: string, hoje: string) {
  if (!ISO.test(prazo) || Number.isNaN(Date.parse(prazo))) throw new Error("Informe a data no formato AAAA-MM-DD.");
  const plano = planejar(prazo, hoje);
  const { error: eE } = await db.from("editais").update({ prazo_confirmado: prazo }).eq("id", editalId);
  if (eE) throw new Error(`Confirmação do prazo: ${eE.message}`);
  const { data: existentes, error: eL } = await db.from("edital_tarefas").select("id, titulo, responsavel, concluida").eq("edital_id", editalId);
  if (eL) throw new Error(`Leitura das tarefas: ${eL.message}`);
  const feitas = new Set((existentes ?? []).filter((t) => t.concluida).map((t) => t.titulo as string));
  const responsaveis = new Map((existentes ?? []).filter((t) => t.responsavel).map((t) => [t.titulo as string, t.responsavel as string]));
  const abertas = (existentes ?? []).filter((t) => !t.concluida).map((t) => t.id as string);
  if (abertas.length) {
    const { error } = await db.from("edital_tarefas").delete().in("id", abertas);
    if (error) throw new Error(`Atualização das tarefas: ${error.message}`);
  }
  const novas = plano.filter((t) => !feitas.has(t.titulo)).map((t) => ({ edital_id: editalId, ...t, responsavel: responsaveis.get(t.titulo) ?? null }));
  if (novas.length) {
    const { error } = await db.from("edital_tarefas").insert(novas);
    if (error) throw new Error(`Gravação das tarefas: ${error.message}`);
  }
  return { tarefas: novas.length, mantidas: feitas.size };
}

export async function atualizarTarefa(db: SupabaseClient, tarefaId: string, dados: { responsavel?: string | null; data?: string; concluida?: boolean }) {
  const mudanca: Record<string, unknown> = {};
  if (dados.responsavel !== undefined) mudanca.responsavel = dados.responsavel?.trim().slice(0, 120) || null;
  if (dados.data !== undefined) {
    if (!ISO.test(dados.data)) throw new Error("Data inválida.");
    mudanca.data = dados.data;
  }
  if (dados.concluida !== undefined) mudanca.concluida = Boolean(dados.concluida);
  if (!Object.keys(mudanca).length) throw new Error("Nada para atualizar.");
  const { data, error } = await db.from("edital_tarefas").update(mudanca).eq("id", tarefaId).select("id").maybeSingle();
  if (error) throw new Error(`Atualização da tarefa: ${error.message}`);
  if (!data) throw new Error("Tarefa não encontrada.");
}

/** Tarefas abertas com data em até 3 dias, para os avisos diários de cada conta. */
export async function tarefasProximas(db: SupabaseClient, hoje: string, ate: string) {
  const { data, error } = await db
    .from("edital_tarefas")
    .select("id, dono_id, titulo, responsavel, data, edital_id, editais(titulo)")
    .eq("concluida", false)
    .gte("data", hoje)
    .lte("data", ate)
    .order("data");
  if (error) throw new Error(`Leitura das tarefas: ${error.message}`);
  return data ?? [];
}
