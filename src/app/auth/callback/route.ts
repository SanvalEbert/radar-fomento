import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/servidor";

/** Volta do Google, da confirmação de e-mail e do link de nova senha. Só redireciona para caminhos internos. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const pedido = request.nextUrl.searchParams.get("proximo") ?? "/radar";
  const proximo = /^\/(?!\/)[\w\-/?=&]*$/.test(pedido) ? pedido : "/radar";
  if (code) {
    const db = await supabaseServidor();
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    if (!error) {
      // Primeiro acesso vai para o perfil (nome, instituição e fontes a seguir).
      const { data: perfil } = await db.from("perfis").select("primeiro_acesso_concluido").eq("id", data.user.id).maybeSingle();
      const destino = perfil && !perfil.primeiro_acesso_concluido && proximo === "/radar" ? "/perfil?bem-vindo=1" : proximo;
      return NextResponse.redirect(new URL(destino, request.url));
    }
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", request.url));
}
