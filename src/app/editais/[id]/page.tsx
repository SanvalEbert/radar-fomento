import Link from "next/link";
import { notFound } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { EnvioArquivo } from "@/components/EnvioArquivo";
import { AvaliacaoCandidato, RecalcularMatch } from "@/components/AcoesCandidato";
import { AnalisarRegrasEquipe, AnexosDoEdital, ConfirmarPrazo, GerarRoteiro, IdentificarProdutos, LinhaTarefa, SituacaoEdital, type TarefaTela } from "@/components/Dossie";
import { EXIGENCIA, TIPOS_PRODUTO, type Produtos } from "@/lib/editais/produtos";
import { etapaValida, type Etapa } from "@/lib/jornada";
import { contribuintesPorProduto, timeDoEdital } from "@/lib/editais/servico";
import { CATEGORIAS, type RegrasEquipe } from "@/lib/equipe/regras";
import { TITULACAO } from "@/lib/equipe/time";
import { divergenciaDePrazo, hojeNaBahia } from "@/lib/cronograma/planejar";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { proximosAlertas, type Marco } from "@/lib/editais/alertas";
import { dataBr, indice, MARCO, moeda, PAPEL, STATUS_EDITAL } from "@/lib/formato";

export const dynamic = "force-dynamic";

interface Requisito { descricao: string; tipo: string; obrigatorio: boolean }
interface Valor { descricao: string; valor_min: number | null; valor_max: number | null }

export default async function Edital({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etapa?: string }> }) {
  const { id } = await params;
  const etapa = etapaValida((await searchParams).etapa);
  return <Estrutura ativa="editais" etapa={etapa} editalId={id}><Conteudo id={id} etapa={etapa} /></Estrutura>;
}

const SITUACAO_REGRA: Record<string, [string, string]> = {
  obrigatorio: ["Obrigatório", "forte"], permitido: ["Permitido", "azul"], vedado: ["Não permitido", ""], nao_informado: ["Edital não trata", ""],
};

async function Conteudo({ id, etapa }: { id: string; etapa: Etapa }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: e } = await db.from("editais").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const [{ data: candidatos }, { data: minutas }, { data: areas }, { data: anexos }, { data: tarefas }, { data: origem }] = await Promise.all([
    db.from("edital_candidatos").select("*, pesquisadores(nome, formacao, instituicao)").eq("edital_id", id).order("aderencia", { ascending: false }).limit(200),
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
  const regras = (e.regras_equipe ?? null) as RegrasEquipe | null;
  const time = etapa === "match" ? await timeDoEdital(db, id, regras) : null;
  const produtos = (e.produtos ?? null) as Produtos | null;
  const contribuintes = etapa === "analise" ? await contribuintesPorProduto(db, produtos) : [];
  const { count: totalBase } = etapa === "match" ? await db.from("pesquisadores").select("id", { count: "exact", head: true }) : { count: null };
  const roteiro = (minutas ?? []).find((m) => m.tipo === "roteiro");

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href="/radar">Radar diário</Link> › <Link href="/editais" style={{ textDecoration: "none" }}>Editais</Link> › {e.agencia ?? "agência não informada"}{e.numero ? ` · ${e.numero}` : ""}</div>
          <h1>{e.titulo}</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>
            {e.plataforma_submissao ?? "Plataforma não informada"} · prazo {dataBr(e.prazo_submissao)}
            {alertas[0]?.tipo === "submissao" && <span style={{ color: "var(--laranja-texto)" }}> · faltam {alertas[0].diasRestantes} dias</span>}
          </p>
        </div>
        {editor ? <SituacaoEdital editalId={id} atual={e.status} /> : <span className="tag">{STATUS_EDITAL[e.status] ?? e.status}</span>}
      </header>

      {etapa === "analise" && (
        <>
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

      <section className="caixa" id="produtos">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "flex-end", marginBottom: 14 }}>
          <div style={{ flex: "1 1 420px" }}>
            <h2>Produtos da pesquisa</h2>
            <p className="fraco" style={{ margin: "4px 0 0", fontSize: 13 }}>
              {produtos ? `Identificados no edital e nos anexos em ${dataBr(e.produtos_em)}. Cada produto indica as competências necessárias e quem da base tem nota 2 ou 3 nas áreas relacionadas.` : "Entregas exigidas, resultados esperados e desdobramentos compatíveis com o objeto do edital, com as competências e as pessoas da base que cada produto envolve."}
            </p>
          </div>
          {editor && <IdentificarProdutos editalId={id} jaLidos={Boolean(produtos)} />}
        </div>
        {produtos ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12, alignItems: "start" }}>
              {produtos.produtos.map((p, i) => (
                <article key={i} style={{ border: "1px solid var(--linha)", borderTop: `2px solid ${p.exigencia === "obrigatorio" ? "var(--laranja)" : p.exigencia === "esperado" ? "var(--azul-claro)" : "var(--linha-forte)"}`, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8, background: "var(--cartao-2)" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <span className={`tag ${p.exigencia === "obrigatorio" ? "forte" : p.exigencia === "esperado" ? "azul" : ""}`}>{EXIGENCIA[p.exigencia]}</span>
                    <span className="tag">{TIPOS_PRODUTO[p.tipo]}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{p.produto}</h3>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{p.descricao}</p>
                  {p.base_no_edital && <p className="fraco" style={{ margin: 0, fontSize: 12 }}>Base no edital: {p.base_no_edital}</p>}
                  {!!p.competencias.length && <div style={{ fontSize: 13 }}><span className="rotulo">Competências</span><div style={{ marginTop: 4 }}>{p.competencias.join("; ")}</div></div>}
                  {(p.publico || p.parceiros) && <div style={{ fontSize: 13 }}>{p.publico && <div><span className="fraco">Público:</span> {p.publico}</div>}{p.parceiros && <div><span className="fraco">Parceiros externos:</span> {p.parceiros}</div>}</div>}
                  <div style={{ fontSize: 13, borderTop: "1px solid var(--linha)", paddingTop: 8 }}>
                    <span className="rotulo">Quem da base contribui</span>
                    <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {(contribuintes[i] ?? []).map((c) => <Link key={c.pesquisador_id} href={`/pesquisadores/${c.pesquisador_id}`} className="tag" title={c.nome} style={{ textDecoration: "none" }}>{nomeCurto(c.nome)}</Link>)}
                      {!(contribuintes[i] ?? []).length && <span className="fraco">{p.areas.length ? "Ninguém na base com nota 2 ou 3 nas áreas do produto; competência a buscar fora da base." : "Produto sem área da taxonomia associada."}</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {!!produtos.observacoes.length && <ul style={{ margin: "14px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--texto-2)" }}>{produtos.observacoes.map((o, i) => <li key={i}>{o}</li>)}</ul>}
          </>
        ) : <p className="fraco" style={{ margin: 0 }}>Os produtos ainda não foram identificados para este edital.</p>}
      </section>

      <section className="caixa" id="anexos">
        <h2 style={{ marginBottom: 10 }}>Anexos do edital</h2>
        <ul style={{ margin: "0 0 12px", padding: 0, listStyle: "none", fontSize: 14 }}>
          {(anexos ?? []).map((a) => (
            <li key={a.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--linha)" }}>
              {a.nome}{a.origem_url ? <span className="fraco" style={{ fontSize: 12 }}> · <a href={a.origem_url} target="_blank" rel="noreferrer">origem</a></span> : <span className="fraco" style={{ fontSize: 12 }}> · enviado por você</span>}
            </li>
          ))}
          {!anexos?.length && <li className="fraco">Nenhum anexo guardado. Formulários, modelos de proposta e termos melhoram o roteiro.</li>}
        </ul>
        {editor && <AnexosDoEdital editalId={id} temOrigem={Boolean(e.url_fonte)} />}

      </section>
        </>
      )}
      {etapa === "match" && (
        <>
      <section className="caixa">
        <h2 style={{ marginBottom: 8 }}>Projeto</h2>
        {roteiro ? (
          <p style={{ margin: 0, lineHeight: 1.55 }}><strong>{roteiro.titulo_projeto}</strong>{(roteiro as { ideia?: string | null }).ideia ? <span className="fraco"> · ideia do grupo: {(roteiro as { ideia?: string | null }).ideia}</span> : null}</p>
        ) : (
          <p style={{ margin: 0, lineHeight: 1.55 }}>{e.objetivo ?? "Objetivo não informado."} <span className="fraco">O título e a ideia do projeto aparecem aqui quando o grupo gerar a <Link href={`/editais/${id}?etapa=minuta`}>minuta-roteiro</Link>.</span></p>
        )}
      </section>

      <section className="caixa">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "flex-end", marginBottom: 14 }}>
          <div>
            <h2>Quem pode compor a equipe</h2>
            <p className="fraco" style={{ margin: "4px 0 0", fontSize: 13 }}>{regras ? `Lido do edital e dos anexos em ${dataBr(e.regras_equipe_em)}. Confira no texto oficial.` : "Tamanho da equipe, estudantes, empresas e parcerias, como o edital determina."}</p>
          </div>
          {editor && <AnalisarRegrasEquipe editalId={id} jaLidas={Boolean(regras)} />}
        </div>
        {regras ? (
          <>
            <dl style={{ margin: "0 0 14px", display: "grid", gridTemplateColumns: "170px minmax(0,1fr)", gap: "8px 16px", fontSize: 14 }}>
              <dt className="fraco">Tamanho da equipe</dt><dd style={{ margin: 0 }}>{regras.tamanho_minimo || regras.tamanho_maximo ? [regras.tamanho_minimo ? `mínimo ${regras.tamanho_minimo}` : null, regras.tamanho_maximo ? `máximo ${regras.tamanho_maximo}` : null].filter(Boolean).join(", ") + " membros" : "o edital não fixa"}</dd>
              <dt className="fraco">Coordenação</dt><dd style={{ margin: 0 }}>{regras.coordenacao || "—"}</dd>
              {!!regras.parcerias.length && <><dt className="fraco">Parcerias</dt><dd style={{ margin: 0 }}>{regras.parcerias.join("; ")}</dd></>}
              {!!regras.bolsas.length && <><dt className="fraco">Bolsas</dt><dd style={{ margin: 0 }}>{regras.bolsas.join("; ")}</dd></>}
            </dl>
            <div className="rolagem">
              <table style={{ minWidth: 640 }}>
                <thead><tr><th scope="col" style={{ width: "34%" }}>QUEM</th><th scope="col" style={{ width: "16%" }}>NO EDITAL</th><th scope="col">CONDIÇÕES</th></tr></thead>
                <tbody>
                  {(Object.keys(CATEGORIAS) as (keyof typeof CATEGORIAS)[]).map((k) => {
                    const c = regras.categorias.find((x) => x.categoria === k);
                    const [rotulo, classe] = SITUACAO_REGRA[c?.situacao ?? "nao_informado"]!;
                    return <tr key={k}><th scope="row" style={{ fontWeight: 500 }}>{CATEGORIAS[k]}</th><td><span className={`tag ${classe}`}>{rotulo}</span></td><td style={{ fontSize: 13, color: "var(--texto-2)" }}>{c?.detalhe || "—"}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            {!!regras.observacoes.length && <ul style={{ margin: "12px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--texto-2)" }}>{regras.observacoes.map((o, i) => <li key={i}>{o}</li>)}</ul>}
          </>
        ) : <p className="fraco" style={{ margin: 0 }}>As regras ainda não foram lidas para este edital.</p>}
      </section>

      {etapa === "match" && totalBase === 0 && (
        <div className="aviso" role="status">
          <strong>Esta conta ainda não tem pesquisadores cadastrados.</strong> O time e os candidatos saem da base de pesquisadores da própria conta.
          Importe a planilha da base ou os currículos Lattes em <Link href="/importar">Importar Lattes e documentos</Link> e depois clique em Recalcular candidatos.
        </div>
      )}
      {time && (
        <section className="caixa" style={{ padding: 0 }}>
          <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--linha)" }}>
            <h2>Time sugerido da nossa base</h2>
            <p className="fraco" style={{ margin: "4px 0 0", fontSize: 13 }}>
              {time.membros.length} {time.membros.length === 1 ? "pessoa" : "pessoas"} de {time.limite} {time.limiteDoEdital ? "(máximo do edital)" : "(sugestão; o edital não fixa máximo)"}. Coordenação por quem tem doutorado e maior aderência; demais vagas por cobertura das áreas do edital. Nomes marcados com ✗ ficam de fora e com ✓ têm prioridade.
            </p>
          </div>
          <div className="rolagem">
            <table style={{ minWidth: 720 }}>
              <thead><tr><th scope="col" style={{ width: "15%" }}>PAPEL</th><th scope="col" style={{ width: "26%" }}>PESSOA</th><th scope="col" style={{ width: "13%" }}>TITULAÇÃO</th><th scope="col" style={{ width: "10%" }}>ADERÊNCIA</th><th scope="col">POR QUE</th></tr></thead>
              <tbody>
                {time.membros.map((m) => (
                  <tr key={m.pesquisador_id}>
                    <td><span className={`tag ${m.papel === "Coordenação" ? "forte" : m.papel === "Estudante" ? "azul" : ""}`}>{m.papel}</span></td>
                    <th scope="row" style={{ fontWeight: 500 }}><Link href={`/pesquisadores/${m.pesquisador_id}`} style={{ color: "var(--texto)" }}>{m.nome}</Link></th>
                    <td style={{ fontSize: 13 }}>{TITULACAO[m.titulacao]}</td>
                    <td className="mono" style={{ fontSize: 16 }}>{indice(m.aderencia)}</td>
                    <td style={{ fontSize: 13, color: "var(--texto-2)" }}>{m.motivo}</td>
                  </tr>
                ))}
                {!time.membros.length && <tr><td colSpan={5} className="fraco">A base não tem nomes com aderência para este edital.</td></tr>}
              </tbody>
            </table>
          </div>
          {(time.alertas.length > 0 || time.areasCobertas.length > 0) && (
            <div style={{ padding: "14px 22px", fontSize: 14, display: "flex", flexDirection: "column", gap: 6 }}>
              {!!time.areasCobertas.length && <div><span className="fraco">Áreas cobertas:</span> {time.areasCobertas.join(", ")}</div>}
              {time.alertas.map((a, i) => <div key={i} style={{ color: "var(--laranja-texto)" }}>{a}</div>)}
            </div>
          )}
        </section>
      )}

      <section className="caixa" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--linha)" }}>
          <div>
            <h2>Todos os candidatos da base</h2>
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

        </>
      )}
      {etapa === "minuta" && (
        <>
      <section className="caixa" id="minuta">
        <h2 style={{ marginBottom: 6 }}>Minuta-roteiro de submissão</h2>
        <p className="fraco" style={{ margin: "0 0 16px", fontSize: 14 }}>Um documento Word para o grupo: o que o edital e os anexos pedem em cada seção, como cada uma será avaliada, quem escreve, perguntas orientadoras, texto inicial, documentos, orçamento e cronograma. O grupo trabalha no arquivo e envia a proposta na plataforma do edital.</p>

        <p style={{ margin: "0 0 16px", fontSize: 14 }}>{anexos?.length ? `${anexos.length} ${anexos.length === 1 ? "anexo guardado entra" : "anexos guardados entram"} no roteiro: ${anexos.map((a) => a.nome).join("; ")}.` : "Nenhum anexo guardado."} <Link href={`/editais/${id}?etapa=analise#anexos`}>Ver ou enviar anexos</Link></p>
        <h3 style={{ fontSize: 15, margin: "0 0 8px" }}>Roteiros gerados</h3>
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

        </>
      )}
      {etapa === "cronograma" && (
        <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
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
              <table className="tabela-tarefas">
                <thead><tr><th scope="col" style={{ width: 50 }}>FEITA</th><th scope="col" style={{ width: 160 }}>DATA</th><th scope="col">TAREFA</th><th scope="col" style={{ width: 220 }}>RESPONSÁVEL</th></tr></thead>
                <tbody>{(tarefas as TarefaTela[]).map((t) => <LinhaTarefa key={t.id} editalId={id} tarefa={t} hoje={hoje} />)}</tbody>
              </table>
            </div>
            <p style={{ margin: 0, padding: "14px 22px", fontSize: 14 }}><a href={`/api/editais/${id}/agenda`}>Baixar para a agenda (.ics)</a> <span className="fraco">· marcos do edital e tarefas abertas, com lembrete na véspera</span></p>
          </>
        ) : <p className="fraco" style={{ margin: 0, padding: "14px 22px" }}>Confirme o prazo para gerar as tarefas.</p>}
      </section>
        </>
      )}
    </>
  );
}

/** Primeiro e último nome, para as etiquetas dos cartões de produto caberem lado a lado. */
function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return partes.length > 2 ? `${partes[0]} ${partes[partes.length - 1]}` : nome;
}
