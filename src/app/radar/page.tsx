import { mensagemAmigavel } from "@/lib/mensagens";
import { Estrutura } from "@/components/Estrutura";
import { AcoesOportunidade, RodarVarredura } from "@/components/AcoesRadar";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { modoRadar, filtroDaConsulta, areaRadar, filtroAreaRadar, linkRadar } from "@/lib/radar/visualizacao";
import { dataBr, indice } from "@/lib/formato";

export const dynamic = "force-dynamic";

const POR_GRUPO = 15;

type Busca = { mostrar?: string; agencia?: string; consulta?: string; area?: string };

export default async function Radar({ searchParams }: { searchParams: Promise<Busca> }) {
  const filtros = await searchParams;
  return <Estrutura ativa="radar"><Conteudo filtros={filtros} /></Estrutura>;
}

function dias(de: string, ate: string) {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
}

async function Conteudo({ filtros }: { filtros: Busca }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(new Date());
  const mostrar = filtros.mostrar === "descartadas" ? "descartadas" : filtros.mostrar === "todas" ? "todas" : "abertas";

  // O modo da consulta é apenas uma visualização: nunca apaga oportunidades do banco.
  const { data: ultima, error: erroColeta } = await db.from("coletas").select("iniciada_em, terminada_em, origem").not("terminada_em", "is", null).order("iniciada_em", { ascending: false }).limit(1).maybeSingle();
  const modo = modoRadar(filtros.consulta, ultima);
  const areaId = areaRadar(filtros.area);
  const filtroConsulta = filtroDaConsulta(modo, ultima);
  let consulta = db.from("minhas_oportunidades").select("id, titulo, url, agencia, prazo, resumo, triagem, areas_triagem, status, edital_id, mensagem, primeira_coleta");
  if (mostrar === "abertas") consulta = consulta.neq("status", "descartada").or(`prazo.is.null,prazo.gte.${hoje}`);
  if (mostrar === "descartadas") consulta = consulta.eq("status", "descartada");
  if (filtros.agencia) consulta = consulta.eq("agencia", filtros.agencia);
  if (areaId !== null) consulta = consulta.contains("areas_triagem", filtroAreaRadar(areaId));
  if (filtroConsulta.consultar && filtroConsulta.intervalo) consulta = consulta.gte("ultima_coleta", filtroConsulta.intervalo.iniciada_em).lte("ultima_coleta", filtroConsulta.intervalo.terminada_em);
  const [{ data: ops, error }, { data: fontes }, { data: areas, error: erroAreas }, { data: comChamadas }] = await Promise.all([
    !filtroConsulta.consultar ? Promise.resolve({ data: [], error: null }) : consulta.order("triagem", { ascending: false }).order("prazo", { ascending: true, nullsFirst: false }).limit(5000),
    db.from("fontes").select("id, nome, agencia, url, ativa, ultima_coleta, ultimo_status, ultima_mensagem, itens_ultima_coleta, observacao, ultimas_ignoradas").order("ativa", { ascending: false }).order("id"),
    db.from("areas_competencia").select("id, nome").order("nome"),
    // Agências com chamadas na conta: inclui as que chegam por fontes que reúnem várias agências (PAP/MCTI).
    db.from("minhas_oportunidades").select("agencia").neq("status", "descartada").limit(5000),
  ]);
  if (error) return <div className="aviso">Não foi possível carregar o radar: {error.message}</div>;
  const nomeArea = new Map((areas ?? []).map((a) => [a.id as number, a.nome as string]));
  const lista = ops ?? [];
  const novasHoje = lista.filter((o) => (o.primeira_coleta as string).slice(0, 10) >= hoje && o.status === "nova").length;
  const aderentes = lista.filter((o) => Number(o.triagem) >= 0.5 && o.status !== "descartada").length;
  const urgentes = lista.filter((o) => o.prazo && dias(hoje, o.prazo) <= 15 && dias(hoje, o.prazo) >= 0).length;
  const ordemFontes = new Map((fontes ?? []).map((f, i) => [f.agencia as string, i]));
  const agencias = ordenarAgencias([...(fontes ?? []).filter((f) => f.ativa).map((f) => f.agencia as string), ...(comChamadas ?? []).map((o) => o.agencia as string)], ordemFontes);
  const porAgencia = new Map<string, typeof lista>();
  for (const o of lista) porAgencia.set(o.agencia as string, [...(porAgencia.get(o.agencia as string) ?? []), o]);
  const posicao = new Map(agencias.map((a, i) => [a, i]));
  const grupos = [...porAgencia.entries()].sort((a, b) => (posicao.get(a[0]) ?? 999) - (posicao.get(b[0]) ?? 999));
  const link = (m: string, a?: string, area: number | null = areaId) => linkRadar(modo, m, a, area);
  const limparFiltros = linkRadar(modo);

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Início · identificação de oportunidades</div>
          <h1>Radar de editais</h1>
          <p className="fraco" style={{ marginTop: 6, fontSize: 13 }}>
            Varredura automática todo dia às 6h (Salvador). Última: {ultima ? `${new Date(ultima.iniciada_em).toLocaleString("pt-BR", { timeZone: "America/Bahia" })} (${ultima.origem})` : "nenhuma ainda"}.
          </p>
        </div>
        <RodarVarredura />
      </header>

      {erroColeta && <div className="aviso" role="alert">Não foi possível consultar o registro da última varredura. Use o histórico de oportunidades ou tente novamente.</div>}
      <div className="radar-controles">
        <nav aria-label="Visualização de resultados" className="radar-modos">
          <a href={linkRadar("ultima", mostrar, filtros.agencia, areaId)} className={`botao secundario${modo === "ultima" ? " selecionado" : ""}`} aria-current={modo === "ultima" ? "page" : undefined}>Última consulta</a>
          <a href={linkRadar("historico", mostrar, filtros.agencia, areaId)} className={`botao secundario${modo === "historico" ? " selecionado" : ""}`} aria-current={modo === "historico" ? "page" : undefined}>Histórico de oportunidades</a>
          <a href="/radar?consulta=limpa" className="botao secundario" aria-current={modo === "limpa" ? "page" : undefined}>Limpar resultados</a>
        </nav>
        <p className="fraco" style={{ margin: 0, fontSize: 13 }}>{modo === "limpa" ? "Visualização limpa. Nenhum registro, edital ou minuta foi excluído." : modo === "ultima" ? "Oportunidades identificadas ou atualizadas na última varredura concluída." : "Oportunidades acumuladas nas varreduras; editais descartados e vencidos ficam acessíveis nos filtros."}</p>
      </div>

      {modo !== "limpa" && (
        <section className="caixa filtro-competencia" aria-label="Busca por área de competência">
          <form method="get" action="/radar" className="filtros">
            <input type="hidden" name="consulta" value={modo} />
            <input type="hidden" name="mostrar" value={mostrar} />
            {filtros.agencia && <input type="hidden" name="agencia" value={filtros.agencia} />}
            <div className="filtro-competencia-campo">
              <label htmlFor="area-radar">Área de competência</label>
              <select id="area-radar" name="area" defaultValue={areaId ?? ""} disabled={!!erroAreas}>
                <option value="">Todas as áreas de competência</option>
                {(areas ?? []).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
            </div>
            <button type="submit" className="botao" disabled={!!erroAreas}>Buscar por área</button>
            {areaId !== null && <a href={link(mostrar, filtros.agencia, null)} className="botao secundario">Limpar área</a>}
          </form>
          {erroAreas ? <p className="fraco" role="alert">Não foi possível carregar as áreas de competência.</p> : <p className="fraco" style={{ fontSize: 13, margin: "10px 0 0" }}>
            {areaId !== null ? <><strong>{nomeArea.get(areaId) ?? "Área selecionada"}</strong> · {lista.length} {lista.length === 1 ? "oportunidade encontrada" : "oportunidades encontradas"}. </> : null}
            A busca usa a classificação preliminar do título e do resumo da chamada; a aderência detalhada é avaliada em Ler edital.
          </p>}
        </section>
      )}

      {modo !== "limpa" && <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 16 }}>
        {[
          ["Em aberto", lista.filter((o) => o.status !== "descartada" && (!o.prazo || o.prazo >= hoje)).length],
          ["Novas hoje", novasHoje],
          ["Triagem ≥ 0,50", aderentes],
          ["Prazo em até 15 dias", urgentes],
        ].map(([rotulo, valor]) => (
          <div className="caixa" key={rotulo as string} style={{ margin: 0 }}>
            <div className="rotulo">{rotulo}</div>
            <div className="mono" style={{ fontSize: 28 }}>{valor}</div>
          </div>
        ))}
      </section>}

      {modo !== "limpa" && <nav aria-label="Filtros" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {(["abertas", "todas", "descartadas"] as const).map((m) => (
          <a key={m} href={link(m, filtros.agencia)} className={`tag${mostrar === m ? " ativa" : ""}`} aria-current={mostrar === m ? "true" : undefined}>{m}</a>
        ))}
        <span className="fraco" style={{ margin: "0 4px" }}>·</span>
        <a href={link(mostrar)} className={`tag${!filtros.agencia ? " ativa" : ""}`}>todas as agências</a>
        {agencias.map((a) => <a key={a} href={link(mostrar, a)} className={`tag${filtros.agencia === a ? " ativa" : ""}`}>{a}</a>)}
        <a href={limparFiltros} className="tag">Limpar filtros</a>
      </nav>}

      {grupos.map(([agencia, itens]) => {
        const altas = itens.filter((o) => Number(o.triagem) >= 0.5).length;
        const proximo = itens.map((o) => o.prazo).filter((p): p is string => !!p && p >= hoje).sort()[0];
        return (
          <details key={agencia} className="caixa grupo" style={{ padding: 0 }} open={areaId !== null || grupos.length <= 3 || altas > 0}>
            <summary>
              <span className="grupo-nome">{agencia}</span>
              <span className="mono fraco" style={{ fontSize: 12 }}>
                {itens.length} {itens.length === 1 ? "chamada" : "chamadas"} · {altas} com triagem ≥ 0,50{proximo ? ` · próximo prazo ${dataBr(proximo)}` : ""}
              </span>
            </summary>
            <div className="rolagem">
              <table style={{ minWidth: 820 }}>
                <thead><tr><th scope="col" style={{ width: "50%" }}>CHAMADA</th><th scope="col">PRAZO</th><th scope="col">TRIAGEM</th><th scope="col">AÇÃO</th></tr></thead>
                <tbody>
                  {(filtros.agencia ? itens : itens.slice(0, POR_GRUPO)).map((o) => {
                    const d = o.prazo ? dias(hoje, o.prazo) : null;
                    const areasOp = ((o.areas_triagem ?? []) as { area_id: number }[]).filter((a) => nomeArea.has(a.area_id));
                    return (
                      <tr key={o.id}>
                        <th scope="row" style={{ fontWeight: 500 }}>
                          <a href={o.url} target="_blank" rel="noreferrer" style={{ color: "var(--texto)", textDecoration: "none" }}>{o.titulo}</a>
                          {o.resumo && <div className="fraco" style={{ fontSize: 12, fontWeight: 400, marginTop: 2 }}>{o.resumo}</div>}
                          {areasOp.length > 0 && <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap" }}>{areasOp.map((a) => <a key={a.area_id} href={link(mostrar, filtros.agencia, a.area_id)} className={`tag${a.area_id === areaId ? " ativa" : ""}`} style={{ fontSize: 11 }} title="Buscar oportunidades desta área">{nomeArea.get(a.area_id)}</a>)}</div>}
                          {o.mensagem && papel !== "editor" && <div style={{ fontSize: 12, color: "var(--laranja-texto)", fontWeight: 400, marginTop: 4 }}>{mensagemAmigavel(o.mensagem)}</div>}
                        </th>
                        <td className="mono" style={{ fontSize: 13, color: d !== null && d <= 7 ? "var(--laranja-texto)" : undefined }}>
                          {o.prazo ? dataBr(o.prazo) : "não informado"}
                          {d !== null && d >= 0 && <div className="fraco" style={{ fontSize: 11 }}>{d === 0 ? "hoje" : `${d} dias`}</div>}
                        </td>
                        <td className="mono" style={{ fontSize: 16, color: Number(o.triagem) >= 0.5 ? "var(--laranja-texto)" : undefined }}>{Number(o.triagem) > 0 ? indice(o.triagem) : "—"}</td>
                        <td>{papel === "editor" ? <AcoesOportunidade id={o.id} status={o.status} editalId={o.edital_id} mensagem={o.mensagem ? mensagemAmigavel(o.mensagem) : null} /> : o.edital_id ? <a href={`/editais/${o.edital_id}`}>Abrir edital</a> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!filtros.agencia && itens.length > POR_GRUPO && (
              <p style={{ padding: "10px 18px", margin: 0 }}>
                <a href={link(mostrar, agencia)}>Ver todas as {itens.length} chamadas de {agencia}</a>
              </p>
            )}
          </details>
        );
      })}
      {!grupos.length && <div className="caixa fraco">{modo === "limpa" ? "Use Iniciar radar para ver as chamadas abertas da varredura mais recente." : areaId !== null ? "Nenhuma oportunidade encontrada para esta área e os filtros ativos. Tente limpar a agência, selecionar o histórico ou escolher outra área." : `Nenhuma chamada neste filtro. Use Iniciar radar para consultar as fontes; a varredura automática roda todo dia às 6h.`}</div>}

      <section className="caixa" id="fontes">
        <h2 style={{ marginBottom: 12 }}>Fontes</h2>
        <div className="rolagem">
          <table style={{ minWidth: 700 }}>
            <thead><tr><th scope="col">FONTE</th><th scope="col">ÚLTIMA VARREDURA</th><th scope="col">RESULTADO</th></tr></thead>
            <tbody>
              {(fontes ?? []).map((f) => (
                <tr key={f.id} style={{ opacity: f.ativa ? 1 : 0.55 }}>
                  <th scope="row" style={{ fontWeight: 500 }}>
                    <a href={f.url} target="_blank" rel="noreferrer" style={{ color: "var(--texto)" }}>{f.nome}</a>
                    {!f.ativa && <span className="tag" style={{ marginLeft: 6, fontSize: 11 }}>desativada</span>}
                    {f.observacao && <div className="fraco" style={{ fontSize: 12, fontWeight: 400 }}>{f.observacao}</div>}
                  </th>
                  <td className="mono" style={{ fontSize: 12 }}>{f.ultima_coleta ? new Date(f.ultima_coleta).toLocaleString("pt-BR", { timeZone: "America/Bahia" }) : "—"}</td>
                  <td style={{ fontSize: 13 }}>
                    {f.ultimo_status === "erro" ? <span style={{ color: "var(--laranja-texto)" }}>Erro: {f.ultima_mensagem}</span> : f.ultima_mensagem ?? "—"}
                    {((f.ultimas_ignoradas ?? []) as { titulo: string; motivo: string }[]).length > 0 && (
                      <details style={{ marginTop: 4 }}>
                        <summary className="fraco" style={{ cursor: "pointer", fontSize: 12 }}>Ver o que ficou de fora e por quê</summary>
                        <ul style={{ margin: "6px 0 0 16px", fontSize: 12 }}>
                          {((f.ultimas_ignoradas ?? []) as { titulo: string; motivo: string }[]).map((i, n) => <li key={n}>{i.titulo} · <span className="fraco">{i.motivo}</span></li>)}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/** Agências das fontes próprias na ordem das fontes; as demais (FAPs trazidas pelo PAP) em ordem alfabética, antes de "Demais FAPs". */
function ordenarAgencias(nomes: string[], ordemFontes: Map<string, number>): string[] {
  const unicas = [...new Set(nomes.filter(Boolean))];
  const proprias = unicas.filter((a) => ordemFontes.has(a) && a !== "Demais FAPs").sort((a, b) => ordemFontes.get(a)! - ordemFontes.get(b)!);
  const internacionais = new Set(["ANR", "ERC", "Horizon Europe"]);
  const nacionais = proprias.filter((a) => !internacionais.has(a));
  const outras = unicas.filter((a) => !ordemFontes.has(a)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...nacionais, ...outras, ...(unicas.includes("Demais FAPs") ? ["Demais FAPs"] : []), ...proprias.filter((a) => internacionais.has(a))];
}
