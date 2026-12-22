import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLICAS = ["/entrar", "/auth", "/api/cron", "/privacidade", "/termos", "/ajuda", "/manual"];

/** Endereço oficial. O endereço da Vercel continua atendendo a API, o login em andamento e a varredura agendada. */
const DOMINIO = "fomento.sanvalebert.com.br";
const ANTIGO = "radar-fomento.vercel.app";

export async function middleware(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  if (request.headers.get("host") === ANTIGO && !caminho.startsWith("/api/") && !caminho.startsWith("/auth")) {
    return NextResponse.redirect(`https://${DOMINIO}${caminho}${request.nextUrl.search}`, 308);
  }
  let resposta = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) return resposta;

  const db = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await db.auth.getUser();
  const publica = request.nextUrl.pathname === "/" || PUBLICAS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!user && !publica) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ erro: "Sessão expirada ou ausente. Entre de novo." }, { status: 401 });
    }
    const destino = request.nextUrl.clone();
    destino.pathname = "/entrar";
    destino.search = "";
    return NextResponse.redirect(destino);
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|marca).*)"],
};
