import { mensagemAmigavel } from "@/lib/mensagens";
import { NextResponse } from "next/server";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { SemChaveDaApiError } from "@/lib/ia/modelo";

/** Garante um editor logado; devolve a sessão ou a resposta de erro. */
export async function exigirEditor() {
  const s = await sessaoAtual();
  if (!s.user) return { erro: NextResponse.json({ erro: "Entre no sistema." }, { status: 401 }) } as const;
  if (s.papel !== "editor") return { erro: NextResponse.json({ erro: "Só editores podem fazer isso." }, { status: 403 }) } as const;
  return { sessao: s } as const;
}

export function respostaDeErro(e: unknown) {
  const mensagem = mensagemAmigavel(e);
  const status = e instanceof SemChaveDaApiError ? 503 : 500;
  console.error(e);
  return NextResponse.json({ erro: mensagem }, { status });
}

export async function arquivoDoForm(form: FormData, campo = "arquivo") {
  const f = form.get(campo);
  if (!(f instanceof File) || !f.size) throw new Error("Nenhum arquivo recebido.");
  return { nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
}
