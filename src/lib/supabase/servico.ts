import { createClient } from "@supabase/supabase-js";
import { configSupabase } from "./config";

/** Cliente com a chave de serviço, só para a rotina agendada (sem usuário logado). Nunca use em código do navegador. */
export function supabaseServico() {
  const { url } = configSupabase();
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada na Vercel: a varredura agendada não pode gravar.");
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
