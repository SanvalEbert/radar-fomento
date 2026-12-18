import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { nomeDoDocx, roteiroParaDocx } from "@/lib/minuta/docx";
import type { Roteiro } from "@/lib/minuta/roteiro";
import type { Marco } from "@/lib/editais/alertas";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; minutaId: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id, minutaId } = await params;
    const db = r.sessao.db;
    const [{ data: m }, { data: e }, { data: tarefas }] = await Promise.all([
      db.from("minutas").select("tipo, conteudo").eq("id", minutaId).eq("edital_id", id).maybeSingle(),
      db.from("editais").select("titulo, numero, agencia, plataforma_submissao, prazo_submissao, prazo_confirmado, url_fonte, cronograma").eq("id", id).maybeSingle(),
      db.from("edital_tarefas").select("titulo, responsavel, data, concluida").eq("edital_id", id).order("data").order("ordem"),
    ]);
    if (!m || !e || m.tipo !== "roteiro" || !m.conteudo) return NextResponse.json({ erro: "Roteiro não encontrado." }, { status: 404 });
    const buffer = await roteiroParaDocx({
      roteiro: m.conteudo as Roteiro,
      edital: { titulo: e.titulo, numero: e.numero, agencia: e.agencia, plataforma: e.plataforma_submissao, prazo: e.prazo_confirmado ?? e.prazo_submissao, url: e.url_fonte },
      marcos: ((e.cronograma ?? []) as Marco[]).map((x) => ({ nome: x.nome, data: x.tipo === "submissao" ? x.data_fim ?? x.data : x.data })),
      tarefas: tarefas ?? [],
      geradoEm: new Date(),
    });
    const nome = nomeDoDocx(e.titulo);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": `attachment; filename="${nome}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
        "cache-control": "private, no-store",
      },
    });
  } catch (err) {
    return respostaDeErro(err);
  }
}
