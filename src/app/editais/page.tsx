import Link from "next/link";
import { Estrutura } from "@/components/Estrutura";
import { EnvioArquivo } from "@/components/EnvioArquivo";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { ETAPAS, destinoEtapa, etapaValida, type Etapa } from "@/lib/jornada";
import { dataBr, indice, MARCO, STATUS_EDITAL } from "@/lib/formato";
import { timeDoEdital } from "@/lib/editais/servico";
import type { RegrasEquipe } from "@/lib/equipe/regras";
import type { Marco } from "@/lib/editais/alertas";
import { hojeNaBahia } from "@/lib/cronograma/planejar";
import type { SupabaseClient } from "@supabase/supabase-js";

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
    .select("id, titulo, numero, agencia, plataforma_submissao, prazo_submissao, prazo_confirmado, status, regras_equipe, cronograma, edital_candidatos(aderencia), minutas(id, tipo, titulo_projeto, created_at), edital_tarefas(id, titulo, responsavel, data, concluida)")
    .order("prazo_submissao", { ascending: true, nullsFirst: false });
  if (error) return <div className="aviso">Não foi possível carregar os editais: {error.message}</div>;
  const hoje = hojeNaBahia();
  const ativos = ((editais ?? []) as unknown as EditalLinha[]).filter((e) => !["descartado", "encerrado"].includes(e.status));
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href="/radar">Radar diário</Link> › Editais</div>
          <h1>{ETAPAS.find((e) => e.id === etapa)?.nome}</h1>
          <p className="fraco">{etapa === "analise" ? "Selecione um edital para continuar." : "Visão de todos os editais em trabalho. Escolha um edital no seletor acima para trabalhar só nele."}</p>
        </div>
      </header>
      {etapa === "match" && <VisaoTimes db={db} editais={ativos} />}
      {etapa === "minuta" && <VisaoMinutas editais={ativos} />}
      {etapa === "cronograma" && <VisaoAgenda editais={ativos} hoje={hoje} />}
      {etapa === "analise" && papel === "editor" && (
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
      {etapa === "analise" && <section className="caixa" style={{ padding: 0 }}>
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
      </section>}
    </>
  );
}

type EditalLinha = {
  id: string; titulo: string; numero: string | null; prazo_submissao: string | null; prazo_confirmado: string | null; status: string;
  regras_equipe: unknown; cronograma: unknown;
  minutas: { id: string; tipo: string; titulo_projeto: string; created_at: string }[] | null;
  edital_tarefas: { id: string; titulo: string; responsavel: string | null; data: string; concluida: boolean }[] | null;
};

const linkEdital = (id: string, etapa: string) => `/editais/${id}?etapa=${etapa}`;

async function VisaoTimes({ db, editais }: { db: SupabaseClient; editais: EditalLinha[] }) {
  const times = await Promise.all(editais.map((e) => timeDoEdital(db, e.id, (e.regras_equipe ?? null) as RegrasEquipe | null)));
  // Quem aparece em mais de um time: ajuda a dividir a carga entre propostas.
  const contagem = new Map<string, number>();
  times.forEach((t) => t.membros.forEach((m) => contagem.set(m.pesquisador_id, (contagem.get(m.pesquisador_id) ?? 0) + 1)));
  return (
    <>
      {editais.map((e, i) => (
        <section key={e.id} className="caixa">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
            <h2 style={{ fontSize: 17 }}><Link href={linkEdital(e.id, "match")} style={{ color: "var(--texto)" }}>{e.titulo}</Link></h2>
            <span className="fraco mono" style={{ fontSize: 12 }}>{times[i]!.candidatos.length} candidatos · {e.regras_equipe ? "regras de equipe lidas" : "regras de equipe não lidas"}</span>
          </div>
          {times[i]!.membros.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {times[i]!.membros.map((m) => (
                <span key={m.pesquisador_id} className={`tag ${m.papel === "Coordenação" ? "forte" : m.papel === "Estudante" ? "azul" : ""}`} style={{ whiteSpace: "normal" }}>
                  {m.papel === "Coordenação" ? "Coord. · " : m.papel === "Estudante" ? "Estud. · " : ""}{m.nome} · {indice(m.aderencia)}{(contagem.get(m.pesquisador_id) ?? 0) > 1 ? ` · em ${contagem.get(m.pesquisador_id)} editais` : ""}
                </span>
              ))}
            </div>
          ) : <p className="fraco" style={{ margin: 0 }}>Sem time sugerido: a base não tem nomes com aderência a este edital.</p>}
          {!!times[i]!.areasDescobertas.length && <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--laranja-texto)" }}>Áreas sem cobertura: {times[i]!.areasDescobertas.join(", ")}</p>}
        </section>
      ))}
      {!editais.length && <div className="caixa fraco">Nenhum edital em trabalho.</div>}
      {[...contagem.values()].some((n) => n > 1) && <p className="fraco" style={{ fontSize: 13, margin: 0 }}>“em N editais” indica quem foi sugerido para mais de uma proposta ao mesmo tempo. Confira se o edital permite e se a pessoa tem disponibilidade.</p>}
    </>
  );
}

function VisaoMinutas({ editais }: { editais: EditalLinha[] }) {
  return (
    <section className="caixa" style={{ padding: 0 }}>
      <div className="rolagem">
        <table style={{ minWidth: 720 }}>
          <thead><tr><th scope="col" style={{ width: "42%" }}>EDITAL</th><th scope="col">MINUTA-ROTEIRO</th><th scope="col" style={{ width: "16%" }}>WORD</th></tr></thead>
          <tbody>
            {editais.map((e) => {
              const roteiros = (e.minutas ?? []).filter((m) => m.tipo === "roteiro").sort((a, b) => b.created_at.localeCompare(a.created_at));
              const r = roteiros[0];
              return (
                <tr key={e.id}>
                  <th scope="row" style={{ fontWeight: 500 }}><Link href={linkEdital(e.id, "minuta")} style={{ color: "var(--texto)" }}>{e.titulo}</Link></th>
                  <td style={{ fontSize: 13 }}>{r ? <><Link href={`/editais/${e.id}/minuta/${r.id}`}>{r.titulo_projeto}</Link><div className="fraco mono" style={{ fontSize: 11 }}>{new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}{roteiros.length > 1 ? ` · ${roteiros.length} versões` : ""}</div></> : <Link href={linkEdital(e.id, "minuta")} className="fraco">Gerar minuta-roteiro</Link>}</td>
                  <td>{r ? <a className="tag forte" href={`/api/editais/${e.id}/minuta/${r.id}/docx`} style={{ textDecoration: "none" }}>baixar Word</a> : "—"}</td>
                </tr>
              );
            })}
            {!editais.length && <tr><td colSpan={3} className="fraco">Nenhum edital em trabalho.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function VisaoAgenda({ editais, hoje }: { editais: EditalLinha[]; hoje: string }) {
  type Item = { data: string; tipo: "marco" | "tarefa"; texto: string; detalhe: string; edital: EditalLinha };
  const itens: Item[] = [];
  for (const e of editais) {
    for (const m of (e.cronograma ?? []) as Marco[]) {
      const data = m.tipo === "submissao" ? m.data_fim ?? m.data : m.data;
      if (data && data >= hoje) itens.push({ data, tipo: "marco", texto: m.nome, detalhe: MARCO[m.tipo] ?? m.tipo, edital: e });
    }
    for (const t of (e.edital_tarefas ?? []).filter((x) => !x.concluida)) itens.push({ data: t.data, tipo: "tarefa", texto: t.titulo, detalhe: t.responsavel ?? "responsável a definir", edital: e });
  }
  itens.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === "marco" ? -1 : 1));
  const meses = new Map<string, Item[]>();
  for (const i of itens) {
    const mes = new Date(`${i.data}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
    meses.set(mes, [...(meses.get(mes) ?? []), i]);
  }
  return (
    <section className="caixa" style={{ padding: 0 }}>
      <div style={{ padding: "16px 22px", borderBottom: "1px solid var(--linha)", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "baseline" }}>
        <h2>Agenda de todos os editais</h2>
        <span style={{ fontSize: 14 }}><a href="/api/agenda">Baixar para a agenda (.ics)</a> <span className="fraco">· datas dos editais e tarefas abertas</span></span>
      </div>
      {[...meses.entries()].map(([mes, lista]) => (
        <div key={mes}>
          <div className="rotulo" style={{ padding: "12px 22px 4px" }}>{mes}</div>
          <table>
            <tbody>
              {lista.map((i, k) => {
                const atrasada = i.tipo === "tarefa" && i.data < hoje;
                return (
                  <tr key={k}>
                    <td className="mono" style={{ width: 110, fontSize: 13, color: i.tipo === "marco" || atrasada ? "var(--laranja-texto)" : undefined }}>{dataBr(i.data)}</td>
                    <td style={{ width: 90 }}><span className={`tag ${i.tipo === "marco" ? "forte" : ""}`}>{i.tipo === "marco" ? "edital" : "tarefa"}</span></td>
                    <th scope="row" style={{ fontWeight: 500 }}>{i.texto}<div className="fraco" style={{ fontSize: 12, fontWeight: 400 }}>{i.detalhe}</div></th>
                    <td style={{ fontSize: 13, width: "38%" }}><Link href={linkEdital(i.edital.id, "cronograma")} style={{ color: "var(--texto-2)" }}>{i.edital.numero ?? i.edital.titulo}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      {!itens.length && <p className="fraco" style={{ margin: 0, padding: "14px 22px" }}>Nenhuma data futura nos editais em trabalho. Confirme o prazo de cada edital para gerar as tarefas.</p>}
    </section>
  );
}
