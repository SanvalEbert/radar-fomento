import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { gerarIcs, type EventoAgenda } from "@/lib/cronograma/ics";
import type { Marco } from "@/lib/editais/alertas";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { id } = await params;
    const db = r.sessao.db;
    const [{ data: e }, { data: tarefas }] = await Promise.all([
      db.from("editais").select("titulo, numero, cronograma, url_fonte").eq("id", id).maybeSingle(),
      db.from("edital_tarefas").select("id, titulo, descricao, responsavel, data").eq("edital_id", id).eq("concluida", false).order("data"),
    ]);
    if (!e) return NextResponse.json({ erro: "Edital não encontrado." }, { status: 404 });
    const curto = e.numero ?? e.titulo.slice(0, 40);
    const eventos: EventoAgenda[] = [
      ...((e.cronograma ?? []) as Marco[]).flatMap((m, i) => {
        const data = m.tipo === "submissao" ? m.data_fim ?? m.data : m.data;
        return data ? [{ id: `${id}-marco-${i}`, titulo: `${curto}: ${m.nome}`, data, descricao: e.url_fonte ?? null }] : [];
      }),
      ...(tarefas ?? []).map((t) => ({ id: t.id as string, titulo: `${curto}: ${t.titulo}`, data: t.data as string, descricao: [t.descricao, t.responsavel ? `Responsável: ${t.responsavel}` : null].filter(Boolean).join("\n") })),
    ];
    return new NextResponse(gerarIcs(e.titulo, eventos), {
      headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="cronograma-edital.ics"`, "cache-control": "private, no-store" },
    });
  } catch (err) {
    return respostaDeErro(err);
  }
}
