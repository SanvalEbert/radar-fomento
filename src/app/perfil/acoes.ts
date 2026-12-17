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
