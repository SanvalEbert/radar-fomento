import Link from "next/link";
import { notFound } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { sessaoAtual } from "@/lib/supabase/servidor";

export const dynamic = "force-dynamic";

const TIPOS: Record<string, string> = { artigo: "Artigo", evento: "Evento", livro: "Livro", capitulo: "Capítulo", orientacao: "Orientação", projeto: "Projeto", patente: "Patente", software: "Software", outro: "Outro" };

function Barra({ score, sugerido }: { score: number | null; sugerido: number | null }) {
  return (
    <span className="barra" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <span key={i} className={score !== null && i <= score ? "on" : score === null && sugerido !== null && i <= sugerido ? "sug" : ""} />
      ))}
    </span>
  );
}

export default async function Perfil({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Estrutura ativa="pesquisadores">
      <Conteudo id={id} />
    </Estrutura>
  );
}

async function Conteudo({ id }: { id: string }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: p } = await db.from("pesquisadores").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: areas }, { data: notas }, { data: producoes, count }, { data: docs }] = await Promise.all([
    db.from("areas_competencia").select("id, nome, ordem").order("ordem"),
    db.from("pesquisador_competencias").select("area_id, score, origem, score_sugerido, evidencias_sugeridas").eq("pesquisador_id", id),
    db.from("producoes").select("id, tipo, titulo, ano, veiculo, doi", { count: "exact" }).eq("pesquisador_id", id).order("ano", { ascending: false, nullsFirst: false }).limit(25),
    db.from("documentos").select("id, tipo, nome_arquivo, status, created_at").eq("pesquisador_id", id).order("created_at", { ascending: false }),
  ]);
  const notaPorArea = new Map((notas ?? []).map((n) => [n.area_id as number, n]));

  const campos: [string, string | null][] = [
    ["Formação", p.formacao], ["Áreas principais", p.areas_principais], ["Subcompetências", p.subcompetencias],
    ["Métodos e tecnologias", p.metodos_tecnologias], ["Domínios de aplicação", p.dominios_aplicacao],
    ["Evidências", p.evidencias], ["Complementaridades", p.complementaridades], ["Observações", p.observacoes],
  ];

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href="/pesquisadores" style={{ textDecoration: "none" }}>Pesquisadores</Link> › perfil</div>
          <h1>{p.nome}</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>{p.instituicao}{p.email ? ` · ${p.email}` : ""}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {p.lattes_url && <a className="botao secundario" href={p.lattes_url} target="_blank" rel="noreferrer">Lattes</a>}
          {p.orcid && <a className="botao secundario" href={p.orcid} target="_blank" rel="noreferrer">ORCID</a>}
        </div>
      </header>

      <section className="grade" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <div><div className="rotulo">Potencial de liderança</div><div className="numero" style={{ fontSize: 22 }}>{p.potencial_lideranca ?? "—"}</div></div>
        <div><div className="rotulo">Confiança do perfil</div><div className="numero" style={{ fontSize: 22, color: p.confianca_perfil === "Baixa" ? "var(--laranja-texto)" : undefined }}>{p.confianca_perfil ?? "—"}</div></div>
        <div><div className="rotulo">Produções importadas</div><div className="numero" style={{ fontSize: 22 }}>{count ?? 0}</div></div>
        <div><div className="rotulo">Lattes lido em</div><div className="numero" style={{ fontSize: 22 }}>{p.lattes_atualizado_em ? new Date(p.lattes_atualizado_em + "T12:00:00").toLocaleDateString("pt-BR") : "—"}</div></div>
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <section className="caixa" style={{ flex: "1 1 380px", padding: 0 }}>
          <div style={{ padding: "18px 22px 6px" }}>
            <h2>Competências</h2>
            <p className="fraco" style={{ fontSize: 13, margin: "6px 0 0" }}>Laranja: nota validada. Azul: nota sugerida pela leitura do Lattes, aguardando validação.</p>
          </div>
          <table>
            <tbody>
              {(areas ?? []).map((a) => {
                const n = notaPorArea.get(a.id);
                const evid = (n?.evidencias_sugeridas as string[] | undefined) ?? [];
                return (
                  <tr key={a.id}>
                    <th scope="row" style={{ fontWeight: 500, width: "50%" }}>{a.nome}</th>
                    <td><Barra score={n?.score ?? null} sugerido={n?.score_sugerido ?? null} /></td>
                    <td className="mono" style={{ fontSize: 12 }}>
                      {n?.score ?? "—"}
                      {n?.score_sugerido !== null && n?.score_sugerido !== undefined && (
                        <span title={evid.join("\n")} style={{ color: "var(--azul-claro)" }}> · sugerida {n.score_sugerido}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="caixa" style={{ flex: "1 1 380px" }}>
          <h2 style={{ marginBottom: 12 }}>Perfil</h2>
          <dl style={{ margin: 0, display: "grid", gap: "10px 16px", gridTemplateColumns: "150px minmax(0, 1fr)", fontSize: 14, lineHeight: 1.5 }}>
            {campos.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}><dt className="fraco">{k}</dt><dd style={{ margin: 0 }}>{v}</dd></div>
            ))}
          </dl>
          {p.resumo_lattes && <p style={{ marginTop: 16, fontSize: 14, lineHeight: 1.55, color: "var(--texto-2)" }}><span className="rotulo">Resumo do Lattes · </span>{p.resumo_lattes}</p>}
        </section>
      </div>

      <section className="caixa" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px 0" }}><h2>Produção recente</h2></div>
        {producoes?.length ? (
          <div className="rolagem">
            <table style={{ minWidth: 600 }}>
              <thead><tr><th scope="col">ANO</th><th scope="col">TIPO</th><th scope="col">TÍTULO</th></tr></thead>
              <tbody>
                {producoes.map((pr) => (
                  <tr key={pr.id}>
                    <td className="mono">{pr.ano ?? "—"}</td>
                    <td>{TIPOS[pr.tipo] ?? pr.tipo}</td>
                    <td>{pr.doi ? <a href={`https://doi.org/${pr.doi}`} target="_blank" rel="noreferrer">{pr.titulo}</a> : pr.titulo}{pr.veiculo && <div className="fraco" style={{ fontSize: 12 }}>{pr.veiculo}</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="fraco" style={{ padding: "8px 22px 18px", margin: 0 }}>Nenhuma produção importada. Importe o XML do Lattes deste pesquisador para preencher.</p>
        )}
      </section>

      {!!docs?.length && (
        <section className="caixa">
          <h2 style={{ marginBottom: 8 }}>Documentos vinculados</h2>
          {docs.map((d) => <div key={d.id} className="mono" style={{ fontSize: 13, padding: "4px 0" }}>{d.nome_arquivo} · {d.status} · {new Date(d.created_at).toLocaleDateString("pt-BR")}</div>)}
        </section>
      )}
    </>
  );
}
