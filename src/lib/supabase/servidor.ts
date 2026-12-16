import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { configSupabase } from "./config";

/** Cliente do Supabase com a sessão do usuário: todas as consultas passam pelas regras de acesso (RLS). */
export async function supabaseServidor() {
  const { url, chave } = configSupabase();
  const loja = await cookies();
  return createServerClient(url, chave, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => loja.set(name, value, options));
        } catch {
          // Em Server Components os cookies são só leitura; o middleware renova a sessão.
        }
      },
    },
  });
}

/** Usuário logado e seu papel no sistema (null quando não é membro). */
export async function sessaoAtual() {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email) return { db, user: null, papel: null } as const;
  const { data } = await db.from("membros").select("papel, nome").eq("email", user.email.toLowerCase()).maybeSingle();
  return { db, user, papel: (data?.papel as "leitor" | "editor" | undefined) ?? null, nome: data?.nome ?? null } as const;
}
