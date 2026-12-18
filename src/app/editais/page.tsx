import Link from "next/link";
import { Estrutura } from "@/components/Estrutura";
import { EnvioArquivo } from "@/components/EnvioArquivo";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { ETAPAS, destinoEtapa, etapaValida, type Etapa } from "@/lib/jornada";
import { dataBr, indice, STATUS_EDITAL } from "@/lib/formato";

export const dynamic = "force-dynamic";

export default async function Editais({ searchParams }: { searchParams: Promise<{ etapa?: string }> }) {
  const etapa = etapaValida((await searchParams).etapa);
  return <Estrutura ativa="editais" etapa={etapa}><Conteudo etapa={etapa} /></Estrutura>;
}

async function Conteudo({ etapa }: { etapa: Etapa }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: editais, error } = await db
    .from("editais")
    .select("id, titulo, agencia, plataforma_submissao, prazo_submissao, prazo_confirmado, status, edital_candidatos(aderencia), minutas(id, tipo, created_at), edital_tarefas(titulo, data, concluida)")
    .order("prazo_submissao", { ascending: true, nullsFirst: false });
  if (error) return <div className="aviso">Não foi possível carregar os editais: {error.message}</div>;
  const hoje = new Date().toISOString().slice(0, 10);
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href="/radar">Radar diário</Link> › Editais</div>
          <h1>{ETAPAS.find((e) => e.id === etapa)?.nome}</h1>
          <p className="fraco">Selecione um edital para continuar nesta etapa.</p>
        </div>
      </header>
      {papel === "editor" && (
        <section className="caixa">
          <h2 style={{ marginBottom: 12 }}>Ler um edital</h2>
          <EnvioArquivo
            endpoint="/api/editais"
            rotulo="PDF DO EDITAL (OU WORD/TEXTO)"
            botao="Ler edital"
            aceita=".pdf,.docx,.txt"
            esperando="Lendo o edital e calculando os candidatos. Isso leva de 1 a 3 minutos; não feche a página."
            destino="/editais/{editalId}"
          />
        </section>
      )}
      <section className="caixa" style={{ padding: 0 }}>
        <div className="rolagem">
          <table style={{ minWidth: 760 }}>
            <thead><tr><th scope="col" style={{ width: "44%" }}>EDITAL</th><th scope="col">AGÊNCIA</th><th scope="col">PRAZO</th><th scope="col">MAIOR ADERÊNCIA</th><th scope="col">SITUAÇÃO</th></tr></thead>
            <tbody>
              {(editais ?? []).map((e) => {
                const maior = Math.max(0, ...(e.edital_candidatos ?? []).map((c: { aderencia: number }) => Number(c.aderencia)));
                const vencido = e.prazo_submissao && e.prazo_submissao < hoje;
                return (
                  <tr key={e.id}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      <Link href={destinoEtapa(etapa, e.id)} style={{ color: "var(--texto)", textDecoration: "none" }}>{e.titulo}</Link>
                      <div className="fraco" style={{ fontSize: 12, fontWeight: 400 }}>{e.plataforma_submissao ?? "Plataforma não informada"}</div>
                    </th>
                    <td>{e.agencia ?? "—"}</td>
                    <td className="mono" style={{ fontSize: 13, color: vencido ? "var(--texto-3)" : undefined }}>{dataBr(e.prazo_confirmado ?? e.prazo_submissao)}{e.prazo_confirmado && <div className="fraco" style={{ fontSize: 10 }}>confirmado</div>}</td>
                    <td className="mono" style={{ fontSize: 16, color: maior >= 0.6 ? "var(--laranja-texto)" : undefined }}>{maior ? indice(maior) : "—"}</td>
                    <td>
                      <span className="tag">{STATUS_EDITAL[e.status] ?? e.status}</span>
                      {(() => {
                        const roteiro = ((e.minutas ?? []) as { id: string; tipo: string; created_at: string }[]).filter((m) => m.tipo === "roteiro").sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
                        const proxima = ((e.edital_tarefas ?? []) as { titulo: string; data: string; concluida: boolean }[]).filter((t) => !t.concluida).sort((a, b) => a.data.localeCompare(b.data))[0];
                        return (
                          <div style={{ fontSize: 12, marginTop: 4, display: "flex", flexDirection: "column", gap: 3 }}>
                            {roteiro && <a href={`/api/editais/${e.id}/minuta/${roteiro.id}/docx`}>Baixar minuta (Word)</a>}
                            {proxima ? <span className="fraco">Próxima tarefa: {proxima.titulo} · {dataBr(proxima.data)}</span> : !e.prazo_confirmado && <Link href={`/editais/${e.id}?etapa=cronograma`} className="fraco">Confirmar prazo e gerar cronograma</Link>}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
              {!editais?.length && <tr><td colSpan={5} className="fraco">Nenhum edital lido ainda. Selecione uma oportunidade no Radar Diário ou envie um edital.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
