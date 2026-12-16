import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/servidor";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const destino = new URL("/pesquisadores", request.url);
  if (code) {
    const db = await supabaseServidor();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(destino);
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", request.url));
}
