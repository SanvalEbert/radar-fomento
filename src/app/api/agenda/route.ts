import { NextResponse } from "next/server";
import { exigirEditor, respostaDeErro } from "@/lib/api";
import { gerarIcs, type EventoAgenda } from "@/lib/cronograma/ics";
import type { Marco } from "@/lib/editais/alertas";

/** Agenda .ics de todos os editais em trabalho da conta: datas dos editais e tarefas abertas. */
export async function GET() {
  const r = await exigirEditor();
  if ("erro" in r) return r.erro;
  try {
    const { data: editais } = await r.sessao.db
      .from("editais")
      .select("id, titulo, numero, url_fonte, cronograma, edital_tarefas(id, titulo, descricao, responsavel, data, concluida)")
      .not("status", "in", "(descartado,encerrado)");
    const eventos: EventoAgenda[] = (editais ?? []).flatMap((e) => {
      const curto = (e.numero as string | null) ?? String(e.titulo).slice(0, 40);
      return [
        ...((e.cronograma ?? []) as Marco[]).flatMap((m, i) => {
          const data = m.tipo === "submissao" ? m.data_fim ?? m.data : m.data;
          return data ? [{ id: `${e.id}-marco-${i}`, titulo: `${curto}: ${m.nome}`, data, descricao: (e.url_fonte as string | null) ?? null }] : [];
        }),
        ...((e.edital_tarefas ?? []) as { id: string; titulo: string; descricao: string | null; responsavel: string | null; data: string; concluida: boolean }[])
          .filter((t) => !t.concluida)
          .map((t) => ({ id: t.id, titulo: `${curto}: ${t.titulo}`, data: t.data, descricao: [t.descricao, t.responsavel ? `Responsável: ${t.responsavel}` : null].filter(Boolean).join("\n") })),
      ];
    });
    return new NextResponse(gerarIcs("Radar de Fomento · editais em trabalho", eventos), {
      headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="agenda-editais.ics"`, "cache-control": "private, no-store" },
    });
  } catch (e) {
    return respostaDeErro(e);
  }
}
