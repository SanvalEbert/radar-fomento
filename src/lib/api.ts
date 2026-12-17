import { mensagemAmigavel } from "@/lib/mensagens";
import { NextResponse } from "next/server";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { SemChaveDaApiError } from "@/lib/ia/modelo";

/** Garante uma conta logada; cada conta só altera os próprios dados (regras de acesso no banco). */
export async function exigirEditor() {
  const s = await sessaoAtual();
  if (!s.user) return { erro: NextResponse.json({ erro: "Entre no sistema." }, { status: 401 }) } as const;
  return { sessao: s } as const;
}

/** Garante o administrador (manutenção do catálogo comum: varredura manual e fontes). */
export async function exigirAdmin() {
  const r = await exigirEditor();
  if ("erro" in r) return r;
  if (!r.sessao.admin) return { erro: NextResponse.json({ erro: "Só o administrador pode fazer isso. A varredura das fontes roda sozinha todo dia às 6h." }, { status: 403 }) } as const;
  return r;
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
