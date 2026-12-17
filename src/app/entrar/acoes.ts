"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServidor } from "@/lib/supabase/servidor";

export interface EstadoEntrada { ok: boolean; mensagem: string }

const Email = z.string().trim().toLowerCase().email();
const Senha = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72);

async function origem() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

/** Traduz as mensagens do serviço de autenticação sem revelar se um e-mail existe. */
function traduzir(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/rate limit|too many/i.test(msg)) return "Muitas tentativas seguidas. Aguarde um minuto e tente de novo.";
  if (/password/i.test(msg) && /weak|short|characters/i.test(msg)) return "Escolha uma senha mais forte, com pelo menos 8 caracteres.";
  if (/provider is not enabled|unsupported provider/i.test(msg)) return "O login com Google ainda não foi ativado. Use e-mail e senha.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

export async function entrarComGoogle(): Promise<void> {
  const db = await supabaseServidor();
  const { data, error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${await origem()}/auth/callback` } });
  if (error || !data.url) redirect(/provider is not enabled|unsupported provider/i.test(error?.message ?? "") ? "/entrar?erro=google-inativo" : "/entrar?erro=google");
  redirect(data.url);
}

export async function entrarComSenha(_: EstadoEntrada | null, form: FormData): Promise<EstadoEntrada> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { ok: false, mensagem: "Digite um e-mail válido." };
  const senha = String(form.get("senha") ?? "");
  if (!senha) return { ok: false, mensagem: "Digite sua senha." };
  const db = await supabaseServidor();
  const { error } = await db.auth.signInWithPassword({ email: email.data, password: senha });
  if (error) return { ok: false, mensagem: traduzir(error.message) };
  redirect("/radar");
}

export async function criarConta(_: EstadoEntrada | null, form: FormData): Promise<EstadoEntrada> {
  const nome = String(form.get("nome") ?? "").trim().slice(0, 120);
  const email = Email.safeParse(form.get("email"));
  if (!nome) return { ok: false, mensagem: "Digite seu nome." };
  if (!email.success) return { ok: false, mensagem: "Digite um e-mail válido." };
  const senha = Senha.safeParse(form.get("senha"));
  if (!senha.success) return { ok: false, mensagem: senha.error.issues[0]!.message };
  if (senha.data !== form.get("confirmacao")) return { ok: false, mensagem: "As duas senhas não conferem." };
  const db = await supabaseServidor();
  const { data, error } = await db.auth.signUp({
    email: email.data, password: senha.data,
    options: { data: { full_name: nome }, emailRedirectTo: `${await origem()}/auth/callback` },
  });
  if (error) return { ok: false, mensagem: traduzir(error.message) };
  if (data.session) redirect("/perfil?bem-vindo=1");
  // Mesma resposta para e-mail novo e já cadastrado, para não revelar quem tem conta.
  return { ok: true, mensagem: `Enviamos um link de confirmação para ${email.data}. Abra o link para ativar sua conta.` };
}

export async function recuperarSenha(_: EstadoEntrada | null, form: FormData): Promise<EstadoEntrada> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { ok: false, mensagem: "Digite um e-mail válido." };
  const db = await supabaseServidor();
  await db.auth.resetPasswordForEmail(email.data, { redirectTo: `${await origem()}/auth/callback?proximo=/nova-senha` });
  return { ok: true, mensagem: `Se houver uma conta com ${email.data}, enviamos um link para criar uma nova senha.` };
}

export async function definirNovaSenha(_: EstadoEntrada | null, form: FormData): Promise<EstadoEntrada> {
  const senha = Senha.safeParse(form.get("senha"));
  if (!senha.success) return { ok: false, mensagem: senha.error.issues[0]!.message };
  if (senha.data !== form.get("confirmacao")) return { ok: false, mensagem: "As duas senhas não conferem." };
  const db = await supabaseServidor();
  const { error } = await db.auth.updateUser({ password: senha.data });
  if (error) return { ok: false, mensagem: traduzir(error.message) };
  redirect("/radar");
}
