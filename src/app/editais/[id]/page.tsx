import Link from "next/link";
import { notFound } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { EnvioArquivo } from "@/components/EnvioArquivo";
import { AvaliacaoCandidato, RecalcularMatch } from "@/components/AcoesCandidato";
import { AnexosDoEdital, ConfirmarPrazo, GerarRoteiro, LinhaTarefa, type TarefaTela } from "@/components/Dossie";
import { divergenciaDePrazo, hojeNaBahia } from "@/lib/cronograma/planejar";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { proximosAlertas, type Marco } from "@/lib/editais/alertas";
import { dataBr, indice, MARCO, moeda, PAPEL, STATUS_EDITAL } from "@/lib/formato";

export const dynamic = "force-dynamic";

interface Requisito { descricao: string; tipo: string; obrigatorio: boolean }
interface Valor { descricao: string; valor_min: number | null; valor_max: number | null }

export default async function Edital({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Estrutura ativa="editais" etapa="analise" editalId={id}><Conteudo id={id} /></Estrutura>;
}

async function Conteudo({ id }: { id: string }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: e } = await db.from("editais").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const [{ data: candidatos }, { data: minutas }, { data: areas }, { data: anexos }, { data: tarefas }, { data: origem }] = await Promise.all([
    db.from("edital_candidatos").select("*, pesquisadores(nome, formacao, instituicao)").eq("edital_id", id).order("aderencia", { ascending: false }).limit(15),
    db.from("minutas").select("id, tipo, titulo_projeto, created_at, secoes, conteudo").eq("edital_id", id).order("created_at", { ascending: false }),
    db.from("areas_competencia").select("id, nome"),
    db.from("edital_anexos").select("id, nome, origem_url, criado_em").eq("edital_id", id).order("criado_em"),
    db.from("edital_tarefas").select("id, titulo, descricao, responsavel, data, concluida").eq("edital_id", id).order("data").order("ordem"),
    db.from("oportunidade_usuario").select("oportunidades(prazo)").eq("edital_id", id).maybeSingle(),
  ]);
  const prazoRadar = (origem?.oportunidades as unknown as { prazo: string | null } | null)?.prazo ?? null;
  const divergencia = divergenciaDePrazo(e.prazo_submissao, prazoRadar);
  const nomeArea = new Map((areas ?? []).map((a) => [a.id as number, a.nome as string]));
  const cronograma = (e.cronograma ?? []) as Marco[];
  const alertas = proximosAlertas(cronograma);
  const hoje = hojeNaBahia();
  const editor = papel === "editor";

  return (
    <>
      <header className="cabecalho" id="analise">
        <div>
          <div className="rotulo"><Link href="/radar">Radar diário</Link> › <Link href="/editais" style={{ textDecoration: "none" }}>Editais</Link> › {e.agencia ?? "agência não informada"}{e.numero ? ` · ${e.numero}` : ""}</div>
          <h1>{e.titulo}</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>
            {e.plataforma_submissao ?? "Plataforma não informada"} · prazo {dataBr(e.prazo_submissao)}
            {alertas[0]?.tipo === "submissao" && <span style={{ color: "var(--laranja-texto)" }}> · faltam {alertas[0].diasRestantes} dias</span>}
          </p>
        </div>
        <span className="tag">{STATUS_EDITAL[e.status] ?? e.status}</span>
      </header>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <section className="caixa" style={{ flex: "1 1 420px" }}>
          <h2 style={{ marginBottom: 10 }}>Resumo do edital</h2>
          <p style={{ margin: "0 0 12px", lineHeight: 1.55 }}>{e.objetivo}</p>
          {String(e.resumo ?? "").split("\n").map((l: string, i: number) => <p key={i} style={{ margin: "0 0 8px", lineHeight: 1.5, color: l.startsWith("Atenção") ? "var(--laranja-texto)" : "var(--texto-2)", fontSize: 14 }}>{l}</p>)}
          <dl style={{ margin: "12px 0 0", display: "grid", gridTemplateColumns: "150px minmax(0,1fr)", gap: "8px 16px", fontSize: 14 }}>
            <dt className="fraco">Linhas temáticas</dt><dd style={{ margin: 0 }}>{(e.linhas_tematicas ?? []).join("; ") || "—"}</dd>
            <dt className="fraco">Valores</dt><dd style={{ margin: 0 }}>{((e.valores ?? []) as Valor[]).map((v) => `${v.descricao}${v.valor_max ? `: até ${moeda(v.valor_max)}` : ""}`).join("; ") || "—"}</dd>
            <dt className="fraco">Vigência</dt><dd style={{ margin: 0 }}>{e.vigencia_meses ? `${e.vigencia_meses} meses` : "—"}</dd>
            <dt className="fraco">Documentos</dt><dd style={{ margin: 0 }}>{(e.documentos_exigidos ?? []).join("; ") || "—"}</dd>
            <dt className="fraco">Áreas do edital</dt><dd style={{ margin: 0 }}>{((e.areas_relacionadas ?? []) as { area_id: number; peso: number }[]).map((a) => <span key={a.area_id} className={`tag ${a.peso === 3 ? "forte" : ""}`}>{nomeArea.get(a.area_id)} · peso {a.peso}</span>)}</dd>
          </dl>
          <p className="fraco" style={{ fontSize: 12, margin: "12px 0 0" }}>Lido por {e.modelo_leitura} em {dataBr(e.lido_em)}. Confira os dados com o texto original antes de decidir.</p>
        </section>
        <section className="caixa" style={{ flex: "1 1 320px" }}>
          <h2 style={{ marginBottom: 12 }}>Requisitos</h2>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
            {((e.elegibilidade ?? []) as Requisito[]).map((r, i) => (
              <li key={i} style={{ display: "flex", gap: 10 }}>
                <span className="mono" style={{ fontSize: 11, color: r.obrigatorio ? "var(--laranja-texto)" : "var(--texto-3)", minWidth: 80 }}>{r.obrigatorio ? "OBRIGATÓRIO" : "DESEJÁVEL"}</span>
                <span>{r.descricao}</span>
              </li>
            ))}
            {!e.elegibilidade?.length && <li className="fraco">O leitor não encontrou requisitos de elegibilidade.</li>}
          </ul>
        </section>
      </div>

      <section className="caixa" id="match" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--linha)" }}>
          <div>
            <h2>Pesquisadores em órbita do edital</h2>
            <p className="fraco" style={{ margin: "4px 0 0", fontSize: 13 }}>Aderência = 70% notas nas áreas do edital + 30% termos do edital no perfil e na produção. Pendências não eliminam o nome. Marque ✓ ou ✗ para avaliar a indicação.</p>
          </div>
          {editor && <RecalcularMatch editalId={id} />}
        </div>
        <div className="rolagem">
          <table style={{ minWidth: 900 }}>
            <thead><tr><th scope="col" style={{ width: "22%" }}>PESQUISADOR</th><th scope="col" style={{ width: "9%" }}>ADERÊNCIA</th><th scope="col" style={{ width: "36%" }}>POR QUE APARECE</th><th scope="col" style={{ width: "19%" }}>PENDÊNCIAS</th><th scope="col">PAPEL</th>{editor && <th scope="col">AVALIAR</th>}</tr></thead>
            <tbody>
              {(candidatos ?? []).map((c) => (
                <tr key={c.pesquisador_id}>
                  <th scope="row" style={{ fontWeight: 500 }}><Link href={`/pesquisadores/${c.pesquisador_id}`} style={{ color: "var(--texto)" }}>{c.pesquisadores?.nome}</Link></th>
                  <td className="mono" style={{ fontSize: 18, color: Number(c.aderencia) >= 0.6 ? "var(--laranja-texto)" : undefined }}>{indice(c.aderencia)}</td>
                  <td style={{ fontSize: 13, color: "var(--texto-2)" }}>{(c.justificativa as string[]).map((j, i) => <div key={i}>{j}</div>)}</td>
                  <td style={{ fontSize: 12, color: "var(--laranja-texto)" }}>{(c.pendencias as string[]).map((p, i) => <div key={i}>{p}</div>)}{!c.pendencias?.length && <span className="fraco">—</span>}</td>
                  <td><span className={`tag ${c.papel_sugerido === "coordenacao" ? "forte" : ""}`}>{PAPEL[c.papel_sugerido] ?? "—"}</span></td>
                  {editor && <td><AvaliacaoCandidato editalId={id} pesquisadorId={c.pesquisador_id} inicial={c.avaliacao_humana} /></td>}
                </tr>
              ))}
              {!candidatos?.length && <tr><td colSpan={6} className="fraco">Nenhum pesquisador com aderência acima de 0,15. Verifique as áreas do edital ou importe mais currículos.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="caixa" id="minuta">
        <h2 style={{ marginBottom: 6 }}>Minuta-roteiro de submissão</h2>
        <p className="fraco" style={{ margin: "0 0 16px", fontSize: 14 }}>Um documento Word para o grupo: o que o edital e os anexos pedem em cada seção, como cada uma será avaliada, quem escreve, perguntas orientadoras, texto inicial, documentos, orçamento e cronograma. O grupo trabalha no arquivo e envia a proposta na plataforma do edital.</p>

        <h3 style={{ fontSize: 15, margin: "0 0 8px" }}>Anexos do edital</h3>
        <ul style={{ margin: "0 0 12px", padding: 0, listStyle: "none", fontSize: 14 }}>
          {(anexos ?? []).map((a) => (
            <li key={a.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--linha)" }}>
              {a.nome}{a.origem_url ? <span className="fraco" style={{ fontSize: 12 }}> · <a href={a.origem_url} target="_blank" rel="noreferrer">origem</a></span> : <span className="fraco" style={{ fontSize: 12 }}> · enviado por você</span>}
            </li>
          ))}
          {!anexos?.length && <li className="fraco">Nenhum anexo guardado. Formulários, modelos de proposta e termos melhoram o roteiro.</li>}
        </ul>
        {editor && <AnexosDoEdital editalId={id} temOrigem={Boolean(e.url_fonte)} />}

        <h3 style={{ fontSize: 15, margin: "22px 0 8px" }}>Roteiros gerados</h3>
        {(minutas ?? []).map((m) => (
          <div key={m.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--linha)", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "baseline" }}>
            <Link href={`/editais/${id}/minuta/${m.id}`}>{m.titulo_projeto}</Link>
            <span className="fraco mono" style={{ fontSize: 12 }}>
              {new Date(m.created_at).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}
              {m.tipo === "roteiro" ? ` · roteiro com ${((m.conteudo as { secoes?: unknown[] } | null)?.secoes ?? []).length} seções` : ` · adequação de projeto · ${(m.secoes as { situacao: string }[]).filter((x) => x.situacao === "pronta").length} de ${(m.secoes as unknown[]).length} seções prontas`}
            </span>
            {m.tipo === "roteiro" && <a className="tag forte" href={`/api/editais/${id}/minuta/${m.id}/docx`} style={{ textDecoration: "none" }}>baixar Word</a>}
          </div>
        ))}
        {!minutas?.length && <p className="fraco" style={{ margin: "0 0 8px" }}>Nenhum roteiro gerado ainda.</p>}
        {editor && <div style={{ marginTop: 16 }}><GerarRoteiro editalId={id} anexos={anexos?.length ?? 0} /></div>}

        {editor && (
          <details style={{ marginTop: 20 }}>
            <summary style={{ cursor: "pointer", fontSize: 14 }}>Já tem um projeto escrito? Compare com o edital seção por seção</summary>
            <div style={{ marginTop: 12 }}>
              <EnvioArquivo
                endpoint={`/api/editais/${id}/minuta`}
                rotulo="TEXTO DO SEU PROJETO (PDF, WORD OU TEXTO)"
                botao="Comparar com o edital"
                aceita=".pdf,.docx,.txt"
                esperando="Comparando o projeto com o edital, seção por seção. Isso leva de 1 a 3 minutos."
                destino={`/editais/${id}/minuta/{minutaId}`}
              />
            </div>
          </details>
        )}
      </section>

      <div id="cronograma" style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <section className="caixa" style={{ flex: "999 1 460px" }}>
          <h2 style={{ marginBottom: 14 }}>Cronograma do edital</h2>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
            {cronograma.map((m, i) => {
              const data = m.tipo === "submissao" ? m.data_fim ?? m.data : m.data;
              const passou = data && data < hoje;
              const proxima = alertas[0]?.marco === m.nome;
              return (
                <li key={i} style={{ borderTop: `3px solid ${proxima ? "var(--laranja)" : passou ? "var(--azul-claro)" : "var(--linha)"}`, paddingTop: 8 }}>
                  <div style={{ fontWeight: 500 }}>{m.nome}</div>
                  <div className="mono" style={{ fontSize: 12, color: proxima ? "var(--laranja-texto)" : "var(--texto-3)" }}>{MARCO[m.tipo] ?? m.tipo} · {dataBr(data)}</div>
                </li>
              );
            })}
          </ol>
          {!cronograma.length && <p className="fraco">O leitor não encontrou datas no edital.</p>}
        </section>
        <section className="caixa" style={{ flex: "1 1 280px" }}>
          <h2 style={{ marginBottom: 10 }}>Próximos alertas</h2>
          {alertas.slice(0, 4).map((a) => (
            <div key={a.marco} style={{ display: "flex", gap: 12, padding: "8px 0", borderBottom: "1px solid var(--linha)" }}>
              <span className="mono" style={{ minWidth: 52, fontSize: 18, color: a.urgente ? "var(--laranja-texto)" : "var(--texto-2)" }}>{a.diasRestantes}d</span>
              <span>{a.marco}<div className="fraco" style={{ fontSize: 12 }}>{dataBr(a.data)}</div></span>
            </div>
          ))}
          {!alertas.length && <p className="fraco" style={{ margin: 0 }}>Nenhum marco futuro.</p>}
        </section>
      </div>
      <section className="caixa" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--linha)", display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 360px" }}>
            <h2>Plano interno de preparação</h2>
            <p className="fraco" style={{ margin: "4px 0 0", fontSize: 13 }}>Montado de trás para frente a partir do prazo confirmado, com margem de 2 dias. As tarefas de hoje e de amanhã entram nos avisos por e-mail.</p>
            {divergencia && <p className="aviso" style={{ margin: "10px 0 0", fontSize: 14 }}>{divergencia}</p>}
            {e.prazo_confirmado && <p style={{ margin: "8px 0 0", fontSize: 14 }}>Prazo confirmado: <strong>{dataBr(e.prazo_confirmado)}</strong></p>}
          </div>
          {editor && <ConfirmarPrazo editalId={id} sugerido={e.prazo_submissao} confirmado={e.prazo_confirmado} temTarefas={Boolean(tarefas?.length)} />}
        </div>
        {tarefas?.length ? (
          <>
            <div className="rolagem">
              <table style={{ minWidth: 720 }}>
                <thead><tr><th scope="col" style={{ width: 50 }}>FEITA</th><th scope="col" style={{ width: 160 }}>DATA</th><th scope="col">TAREFA</th><th scope="col" style={{ width: 220 }}>RESPONSÁVEL</th></tr></thead>
                <tbody>{(tarefas as TarefaTela[]).map((t) => <LinhaTarefa key={t.id} editalId={id} tarefa={t} hoje={hoje} />)}</tbody>
              </table>
            </div>
            <p style={{ margin: 0, padding: "14px 22px", fontSize: 14 }}><a href={`/api/editais/${id}/agenda`}>Baixar para a agenda (.ics)</a> <span className="fraco">· marcos do edital e tarefas abertas, com lembrete na véspera</span></p>
          </>
        ) : <p className="fraco" style={{ margin: 0, padding: "14px 22px" }}>Confirme o prazo para gerar as tarefas.</p>}
      </section>
    </>
  );
}
