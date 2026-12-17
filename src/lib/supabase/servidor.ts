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

export interface Perfil {
  id: string; email: string; nome: string | null; instituicao: string | null; admin: boolean;
  fontes_desligadas: number[]; primeiro_acesso_concluido: boolean;
}

/**
 * Usuário logado e seu perfil. Cada conta é dona dos próprios dados (as regras de acesso do banco garantem o isolamento),
 * por isso toda conta logada pode editar o que é seu ("editor"); o administrador mantém o catálogo comum de fontes.
 */
export async function sessaoAtual() {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { db, user: null, papel: null, perfil: null, admin: false, nome: null } as const;
  const { data } = await db.from("perfis").select("id, email, nome, instituicao, admin, fontes_desligadas, primeiro_acesso_concluido").eq("id", user.id).maybeSingle();
  const perfil = (data as Perfil | null) ?? null;
  return { db, user, papel: "editor" as const, perfil, admin: Boolean(perfil?.admin), nome: perfil?.nome ?? null } as const;
}
