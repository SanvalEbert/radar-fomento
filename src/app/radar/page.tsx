import { Estrutura } from "@/components/Estrutura";
import { AcoesOportunidade, RodarVarredura } from "@/components/AcoesRadar";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { dataBr, indice } from "@/lib/formato";

export const dynamic = "force-dynamic";

const POR_GRUPO = 15;

type Busca = { mostrar?: string; agencia?: string };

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

  let consulta = db.from("oportunidades").select("id, titulo, url, agencia, prazo, resumo, triagem, areas_triagem, status, edital_id, mensagem, primeira_coleta");
  if (mostrar === "abertas") consulta = consulta.neq("status", "descartada").or(`prazo.is.null,prazo.gte.${hoje}`);
  if (mostrar === "descartadas") consulta = consulta.eq("status", "descartada");
  if (filtros.agencia) consulta = consulta.eq("agencia", filtros.agencia);
  const [{ data: ops, error }, { data: fontes }, { data: areas }, { data: ultima }] = await Promise.all([
    consulta.order("triagem", { ascending: false }).order("prazo", { ascending: true, nullsFirst: false }).limit(5000),
    db.from("fontes").select("id, nome, agencia, url, ativa, ultima_coleta, ultimo_status, ultima_mensagem, itens_ultima_coleta, observacao, ultimas_ignoradas").order("ativa", { ascending: false }).order("id"),
    db.from("areas_competencia").select("id, nome"),
    db.from("coletas").select("iniciada_em, origem").order("iniciada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (error) return <div className="aviso">Não foi possível carregar o radar: {error.message}</div>;
  const nomeArea = new Map((areas ?? []).map((a) => [a.id as number, a.nome as string]));
  const lista = ops ?? [];
  const novasHoje = lista.filter((o) => (o.primeira_coleta as string).slice(0, 10) >= hoje && o.status === "nova").length;
  const aderentes = lista.filter((o) => Number(o.triagem) >= 0.5 && o.status !== "descartada").length;
  const urgentes = lista.filter((o) => o.prazo && dias(hoje, o.prazo) <= 15 && dias(hoje, o.prazo) >= 0).length;
  const agencias = [...new Set((fontes ?? []).filter((f) => f.ativa).map((f) => f.agencia as string))];
  const ordemFontes = new Map((fontes ?? []).map((f, i) => [f.agencia as string, i]));
  const porAgencia = new Map<string, typeof lista>();
  for (const o of lista) porAgencia.set(o.agencia as string, [...(porAgencia.get(o.agencia as string) ?? []), o]);
  const grupos = [...porAgencia.entries()].sort((a, b) => (ordemFontes.get(a[0]) ?? 99) - (ordemFontes.get(b[0]) ?? 99));
  const link = (m: string, a?: string) => `/radar?mostrar=${m}${a ? `&agencia=${encodeURIComponent(a)}` : ""}`;

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Fase 3 · radar diário</div>
          <h1>Radar de editais</h1>
          <p className="fraco" style={{ marginTop: 6, fontSize: 13 }}>
            Varredura automática todo dia às 6h (Salvador). Última: {ultima ? `${new Date(ultima.iniciada_em).toLocaleString("pt-BR", { timeZone: "America/Bahia" })} (${ultima.origem})` : "nenhuma ainda"}.
          </p>
        </div>
        {papel === "editor" && <RodarVarredura />}
      </header>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 16 }}>
        {[
          ["Em aberto", lista.filter((o) => o.status !== "descartada").length],
          ["Novas hoje", novasHoje],
          ["Triagem ≥ 0,50", aderentes],
          ["Prazo em até 15 dias", urgentes],
        ].map(([rotulo, valor]) => (
          <div className="caixa" key={rotulo as string} style={{ margin: 0 }}>
            <div className="rotulo">{rotulo}</div>
            <div className="mono" style={{ fontSize: 28 }}>{valor}</div>
          </div>
        ))}
      </section>

      <nav aria-label="Filtros" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {(["abertas", "todas", "descartadas"] as const).map((m) => (
          <a key={m} href={link(m, filtros.agencia)} className={`tag${mostrar === m ? " ativa" : ""}`} aria-current={mostrar === m ? "true" : undefined}>{m}</a>
        ))}
        <span className="fraco" style={{ margin: "0 4px" }}>·</span>
        <a href={link(mostrar)} className={`tag${!filtros.agencia ? " ativa" : ""}`}>todas as agências</a>
        {agencias.map((a) => <a key={a} href={link(mostrar, a)} className={`tag${filtros.agencia === a ? " ativa" : ""}`}>{a}</a>)}
      </nav>

      {grupos.map(([agencia, itens]) => {
        const altas = itens.filter((o) => Number(o.triagem) >= 0.5).length;
        const proximo = itens.map((o) => o.prazo).filter((p): p is string => !!p && p >= hoje).sort()[0];
        return (
          <details key={agencia} className="caixa grupo" style={{ padding: 0 }} open={grupos.length <= 3 || altas > 0}>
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
                    const areasOp = ((o.areas_triagem ?? []) as { area_id: number }[]).map((a) => nomeArea.get(a.area_id)).filter(Boolean);
                    return (
                      <tr key={o.id}>
                        <th scope="row" style={{ fontWeight: 500 }}>
                          <a href={o.url} target="_blank" rel="noreferrer" style={{ color: "var(--texto)", textDecoration: "none" }}>{o.titulo}</a>
                          {o.resumo && <div className="fraco" style={{ fontSize: 12, fontWeight: 400, marginTop: 2 }}>{o.resumo}</div>}
                          {areasOp.length > 0 && <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap" }}>{areasOp.map((a) => <span key={a} className="tag" style={{ fontSize: 11 }}>{a}</span>)}</div>}
                          {o.mensagem && <div style={{ fontSize: 12, color: "var(--laranja-texto)", fontWeight: 400, marginTop: 4 }}>{o.mensagem}</div>}
                        </th>
                        <td className="mono" style={{ fontSize: 13, color: d !== null && d <= 7 ? "var(--laranja-texto)" : undefined }}>
                          {o.prazo ? dataBr(o.prazo) : "não informado"}
                          {d !== null && d >= 0 && <div className="fraco" style={{ fontSize: 11 }}>{d === 0 ? "hoje" : `${d} dias`}</div>}
                        </td>
                        <td className="mono" style={{ fontSize: 16, color: Number(o.triagem) >= 0.5 ? "var(--laranja-texto)" : undefined }}>{Number(o.triagem) > 0 ? indice(o.triagem) : "—"}</td>
                        <td>{papel === "editor" ? <AcoesOportunidade id={o.id} status={o.status} editalId={o.edital_id} /> : o.edital_id ? <a href={`/editais/${o.edital_id}`}>Abrir edital</a> : "—"}</td>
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
      {!grupos.length && <div className="caixa fraco">Nenhuma chamada neste filtro. {papel === "editor" ? "Rode uma varredura para buscar as chamadas abertas." : ""}</div>}

      <section className="caixa">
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
