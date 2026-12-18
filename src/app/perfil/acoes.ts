"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServidor } from "@/lib/supabase/servidor";

const Dados = z.object({
  nome: z.string().trim().min(2, "Digite seu nome.").max(120),
  instituicao: z.string().trim().max(160),
  seguidas: z.array(z.coerce.number().int().positive()),
});

export async function salvarPerfil(form: FormData): Promise<void> {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/entrar");
  const dados = Dados.safeParse({ nome: form.get("nome"), instituicao: form.get("instituicao") ?? "", seguidas: form.getAll("fonte") });
  if (!dados.success) redirect(`/perfil?erro=${encodeURIComponent(dados.error.issues[0]!.message)}`);
  const { data: fontes } = await db.from("fontes").select("id").eq("ativa", true);
  const seguidas = new Set(dados.data.seguidas);
  const desligadas = (fontes ?? []).map((f) => f.id as number).filter((id) => !seguidas.has(id));
  const { error } = await db.from("perfis").update({
    nome: dados.data.nome, instituicao: dados.data.instituicao || null, fontes_desligadas: desligadas, primeiro_acesso_concluido: true,
  }).eq("id", user.id);
  if (error) redirect(`/perfil?erro=${encodeURIComponent("Não foi possível salvar agora. Tente de novo.")}`);
  revalidatePath("/", "layout");
  redirect("/perfil?salvo=1");
}

const Email = z.string().trim().toLowerCase().email("Digite um e-mail válido.");

/** Autoriza outra conta (pelo e-mail) a consultar a base de pesquisadores desta conta. */
export async function compartilharBase(form: FormData): Promise<void> {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/entrar");
  const email = Email.safeParse(form.get("email"));
  if (!email.success) redirect(`/perfil?erro=${encodeURIComponent(email.error.issues[0]!.message)}#compartilhar`);
  if (email.data === user.email?.toLowerCase()) redirect(`/perfil?erro=${encodeURIComponent("Esse é o e-mail da sua própria conta.")}#compartilhar`);
  const { error } = await db.from("bases_compartilhadas").upsert({ convidado_email: email.data }, { onConflict: "dono_id,convidado_email", ignoreDuplicates: true });
  if (error) redirect(`/perfil?erro=${encodeURIComponent("Não foi possível compartilhar agora. Tente de novo.")}#compartilhar`);
  revalidatePath("/", "layout");
  redirect("/perfil?compartilhada=1#compartilhar");
}

export async function deixarDeCompartilhar(form: FormData): Promise<void> {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/entrar");
  await db.from("bases_compartilhadas").delete().eq("id", String(form.get("id") ?? "")).eq("dono_id", user.id);
  revalidatePath("/", "layout");
  redirect("/perfil#compartilhar");
}
