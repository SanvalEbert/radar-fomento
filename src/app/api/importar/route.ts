import { NextResponse, type NextRequest } from "next/server";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { importarArquivo, type ResultadoImportacao } from "@/lib/importacao/importar";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const { db, user, papel } = await sessaoAtual();
  if (!user) return NextResponse.json({ erro: "Entre no sistema para importar." }, { status: 401 });
  if (papel !== "editor") return NextResponse.json({ erro: "Só editores podem importar arquivos." }, { status: 403 });

  const form = await request.formData();
  const arquivos = form.getAll("arquivos").filter((a): a is File => a instanceof File && a.size > 0);
  const pesquisadorId = (form.get("pesquisadorId") as string | null) || null;
  if (!arquivos.length) return NextResponse.json({ erro: "Nenhum arquivo recebido." }, { status: 400 });
  if (arquivos.length > 20) return NextResponse.json({ erro: "Envie no máximo 20 arquivos por vez." }, { status: 400 });

  const resultados: ResultadoImportacao[] = [];
  for (const arquivo of arquivos) {
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    resultados.push(await importarArquivo(db, { nome: arquivo.name, bytes }, { pesquisadorId, enviadoPor: user.email ?? null }));
  }
  return NextResponse.json({ resultados });
}
