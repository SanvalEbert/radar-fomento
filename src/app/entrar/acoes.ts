"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { supabaseServidor } from "@/lib/supabase/servidor";

export interface EstadoEntrada { ok: boolean; mensagem: string }

const Email = z.string().trim().toLowerCase().email();

export async function enviarLink(_: EstadoEntrada | null, form: FormData): Promise<EstadoEntrada> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { ok: false, mensagem: "Digite um e-mail válido." };
  const db = await supabaseServidor();
  const { data: membro, error: eMembro } = await db.rpc("e_membro", { p_email: email.data });
  if (eMembro) return { ok: false, mensagem: "Não foi possível verificar o cadastro agora. Tente de novo em instantes." };
  // Mesma resposta para membro e não membro, para não revelar quem está cadastrado.
  const resposta = { ok: true, mensagem: `Se ${email.data} estiver cadastrado, um link de acesso chega nesse e-mail em instantes.` };
  if (!membro) return resposta;
  const h = await headers();
  const origem = h.get("origin") ?? `https://${h.get("host")}`;
  const { error } = await db.auth.signInWithOtp({ email: email.data, options: { emailRedirectTo: `${origem}/auth/callback` } });
  if (error) return { ok: false, mensagem: `Não foi possível enviar o link: ${error.message}` };
  return resposta;
}
