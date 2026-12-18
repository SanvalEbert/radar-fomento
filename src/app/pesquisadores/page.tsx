import Link from "next/link";
import { Estrutura } from "@/components/Estrutura";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { normalizarTexto } from "@/lib/normalizar";

export const dynamic = "force-dynamic";

interface Linha {
  id: string;
  dono_id: string;
  nome: string;
  instituicao: string | null;
  confianca_perfil: string | null;
  potencial_lideranca: string | null;
  lattes_atualizado_em: string | null;
  pesquisador_competencias: { area_id: number; score: number | null; score_sugerido: number | null }[];
}

export default async function Pesquisadores({ searchParams }: { searchParams: Promise<{ q?: string; area?: string; confianca?: string }> }) {
  const { q = "", area = "", confianca = "" } = await searchParams;
  return (
    <Estrutura ativa="pesquisadores">
      <Conteudo q={q} area={area} confianca={confianca} />
    </Estrutura>
  );
}

async function Conteudo({ q, area, confianca }: { q: string; area: string; confianca: string }) {
  const { db, papel, user } = await sessaoAtual();
  if (!papel) return null;
  const [{ data: areas }, { data: resumo }, { data: lista, error }, { count: docs }] = await Promise.all([
    db.from("areas_competencia").select("id, nome, ordem").order("ordem"),
    db.from("resumo_competencias").select("*").order("ordem"),
    db
      .from("pesquisadores")
      .select("id, dono_id, nome, instituicao, confianca_perfil, potencial_lideranca, lattes_atualizado_em, pesquisador_competencias(area_id, score, score_sugerido)")
      .eq("ativo", true)
      .order("nome"),
    db.from("documentos").select("id", { count: "exact", head: true }).eq("status", "processado"),
  ]);
  if (error) return <div className="aviso">Não foi possível carregar os pesquisadores: {error.message}</div>;

  const nomeArea = new Map((areas ?? []).map((a) => [a.id as number, a.nome as string]));
  const areaId = Number(area) || null;
  const busca = normalizarTexto(q);
  const todos = (lista ?? []) as Linha[];
  const filtrados = todos.filter((p) =>
    (!busca || normalizarTexto(p.nome).includes(busca)) &&
    (!confianca || p.confianca_perfil === confianca) &&
    (!areaId || p.pesquisador_competencias.some((c) => c.area_id === areaId && (c.score ?? 0) >= 2)),
  );
  const ordenados = areaId
    ? [...filtrados].sort((a, b) => {
        const nota = (p: Linha) => p.pesquisador_competencias.find((c) => c.area_id === areaId)?.score ?? 0;
        return nota(b) - nota(a) || a.nome.localeCompare(b.nome);
      })
    : filtrados;

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Base de pesquisadores · competências em escala de 0 a 3</div>
          <h1>Pesquisadores</h1>
        </div>
        {papel === "editor" && <Link className="botao" href="/importar">Importar Lattes e documentos</Link>}
      </header>

      <section className="grade" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }} aria-label="Resumo">
        <div><div className="rotulo">Pesquisadores</div><div className="numero">{todos.length}</div></div>
        <div><div className="rotulo">Confiança alta</div><div className="numero">{todos.filter((p) => p.confianca_perfil === "Alta").length}</div></div>
        <div><div className="rotulo" style={{ color: "var(--laranja-texto)" }}>Perfis a validar</div><div className="numero" style={{ color: "var(--laranja-texto)" }}>{todos.filter((p) => p.confianca_perfil === "Baixa").length}</div></div>
        <div><div className="rotulo">Documentos importados</div><div className="numero">{docs ?? 0}</div></div>
      </section>

      <form className="filtros" method="get">
        <div style={{ flex: "1 1 260px" }}>
          <label htmlFor="q">BUSCAR POR NOME</label>
          <input id="q" name="q" defaultValue={q} style={{ width: "100%" }} />
        </div>
        <div>
          <label htmlFor="area">COMPETÊNCIA (NOTA 2 OU 3)</label>
          <select id="area" name="area" defaultValue={area}>
            <option value="">Todas</option>
            {(areas ?? []).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="confianca">CONFIANÇA DO PERFIL</label>
          <select id="confianca" name="confianca" defaultValue={confianca}>
            <option value="">Todas</option>
            <option>Alta</option><option>Média</option><option>Baixa</option>
          </select>
        </div>
        <button className="botao secundario" type="submit">Filtrar</button>
      </form>

      <section className="caixa" style={{ padding: 0 }}>
        <div className="rolagem">
          <table style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: "28%" }}>PESQUISADOR</th>
                <th scope="col" style={{ width: "46%" }}>COMPETÊNCIAS (NOTA 2 OU 3)</th>
                <th scope="col" style={{ width: "12%" }}>LIDERANÇA</th>
                <th scope="col" style={{ width: "14%" }}>CONFIANÇA</th>
              </tr>
            </thead>
            <tbody>
              {ordenados.map((p) => {
                const fortes = p.pesquisador_competencias
                  .filter((c) => (c.score ?? 0) >= 2)
                  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
                return (
                  <tr key={p.id}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      <Link href={`/pesquisadores/${p.id}`} style={{ color: "var(--texto)", textDecoration: "none" }}>{p.nome}</Link>
                      <div className="fraco" style={{ fontSize: 12, fontWeight: 400, marginTop: 2 }}>{p.instituicao}{p.dono_id !== user?.id && <span className="tag azul" style={{ marginLeft: 6 }}>base compartilhada</span>}</div>
                    </th>
                    <td>
                      {fortes.length ? fortes.map((c) => (
                        <span key={c.area_id} className={`tag ${c.score === 3 ? "forte" : ""}`}>{nomeArea.get(c.area_id)} · {c.score}</span>
                      )) : <span className="fraco">Sem nota 2 ou 3 registrada</span>}
                    </td>
                    <td>{p.potencial_lideranca ?? "—"}</td>
                    <td><span className={`tag ${p.confianca_perfil === "Baixa" ? "forte" : p.confianca_perfil === "Alta" ? "azul" : ""}`}>{p.confianca_perfil ?? "—"}</span></td>
                  </tr>
                );
              })}
              {!ordenados.length && <tr><td colSpan={4} className="fraco">Nenhum pesquisador com esses filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="caixa" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px 0" }}><h2>Cobertura por competência</h2></div>
        <div className="rolagem">
          <table style={{ minWidth: 560 }}>
            <thead><tr><th scope="col">ÁREA</th><th scope="col">NOTA 2 OU 3</th><th scope="col">NOTA 3</th><th scope="col">MÉDIA</th></tr></thead>
            <tbody>
              {(resumo ?? []).map((r) => (
                <tr key={r.area_id}>
                  <th scope="row" style={{ fontWeight: 500 }}><Link href={`/pesquisadores?area=${r.area_id}`} style={{ color: "var(--texto)" }}>{r.nome}</Link></th>
                  <td className="mono" style={{ color: r.pesquisadores_score_2_ou_mais <= 2 ? "var(--laranja-texto)" : undefined }}>{r.pesquisadores_score_2_ou_mais}</td>
                  <td className="mono">{r.pesquisadores_score_3}</td>
                  <td className="mono">{String(r.score_medio ?? "—").replace(".", ",")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
