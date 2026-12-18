import Link from "next/link";
import { notFound } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { sessaoAtual } from "@/lib/supabase/servidor";
import type { Roteiro } from "@/lib/minuta/roteiro";

export const dynamic = "force-dynamic";

interface Secao {
  secao: string; o_que_o_edital_pede: string; o_que_o_projeto_tem: string; ajuste_sugerido: string;
  texto_proposto: string; situacao: "pronta" | "ajustar" | "falta_conteudo"; limite_caracteres: number | null;
}
const SITUACAO = { pronta: ["Pronta", "azul"], ajustar: ["Ajustar", "forte"], falta_conteudo: ["Falta conteúdo", ""] } as const;

export default async function MinutaPagina({ params }: { params: Promise<{ id: string; minutaId: string }> }) {
  const { id, minutaId } = await params;
  return <Estrutura ativa="editais" etapa="minuta" editalId={id} minuta><Conteudo id={id} minutaId={minutaId} /></Estrutura>;
}

async function Conteudo({ id, minutaId }: { id: string; minutaId: string }) {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: m } = await db.from("minutas").select("*, editais(titulo, plataforma_submissao)").eq("id", minutaId).eq("edital_id", id).maybeSingle();
  if (!m) notFound();
  if (m.tipo === "roteiro" && m.conteudo) return <RoteiroTela id={id} minutaId={minutaId} r={m.conteudo as Roteiro} edital={m.editais?.titulo} modelo={m.modelo} plataforma={m.editais?.plataforma_submissao} />;
  const secoes = m.secoes as Secao[];
  const prontas = secoes.filter((s) => s.situacao === "pronta").length;
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href={`/editais/${id}?etapa=minuta`} style={{ textDecoration: "none" }}>Edital</Link> › minuta · {prontas} de {secoes.length} seções prontas</div>
          <h1>Minuta de submissão</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>{m.titulo_projeto} → {m.editais?.titulo}</p>
        </div>
        <Link className="botao secundario" href={`/editais/${id}?etapa=cronograma`}>Ver cronograma e alertas →</Link>
      </header>
      <div style={{ height: 6, background: "var(--linha)" }}><div style={{ width: `${(prontas / Math.max(1, secoes.length)) * 100}%`, height: 6, background: "var(--laranja)" }} /></div>
      {!!m.alertas?.length && (
        <section className="aviso">
          <div className="rotulo" style={{ color: "var(--laranja-texto)", marginBottom: 6 }}>Pontos de atenção</div>
          {(m.alertas as string[]).map((a, i) => <div key={i} style={{ marginBottom: 4 }}>{a}</div>)}
        </section>
      )}
      {secoes.map((s, i) => (
        <article key={i} className="caixa" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <h2>{s.secao}</h2>
            <span className={`tag ${SITUACAO[s.situacao][1]}`}>{SITUACAO[s.situacao][0]}{s.limite_caracteres ? ` · ${s.texto_proposto.length} / ${s.limite_caracteres} caracteres` : ""}</span>
          </div>
          <div className="grade" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            <div><div className="rotulo">O que o edital pede</div><p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.5 }}>{s.o_que_o_edital_pede}</p></div>
            <div><div className="rotulo">O que o projeto tem</div><p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.5 }}>{s.o_que_o_projeto_tem || "—"}</p></div>
            <div style={{ background: "var(--cartao-2)", borderTop: "2px solid var(--laranja)" }}><div className="rotulo" style={{ color: "var(--laranja-texto)" }}>Ajuste sugerido</div><p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.5 }}>{s.ajuste_sugerido || "Nenhum: a seção já atende."}</p></div>
          </div>
          <div>
            <label htmlFor={`texto-${i}`}>TEXTO PROPOSTO PARA O CAMPO</label>
            <textarea id={`texto-${i}`} readOnly defaultValue={s.texto_proposto} rows={Math.min(14, Math.max(4, Math.ceil(s.texto_proposto.length / 110)))}
              style={{ width: "100%", font: "inherit", fontFamily: "var(--mono)", fontSize: 13, lineHeight: 1.6, padding: 12, background: "var(--menu)", color: "var(--texto)", border: "1px solid var(--linha-forte)", resize: "vertical" }} />
          </div>
        </article>
      ))}
      <p className="fraco" style={{ fontSize: 12 }}>Gerada por {m.modelo}. A minuta orienta o preenchimento: revise cada texto antes de usar. O envio na {m.editais?.plataforma_submissao ?? "plataforma"} é feito pelo proponente, com as próprias credenciais.</p>
    </>
  );
}

function Bloco({ titulo, itens, vazio }: { titulo: string; itens: string[]; vazio: string }) {
  return (
    <div>
      <div className="rotulo">{titulo}</div>
      {itens.length ? <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>{itens.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="fraco" style={{ margin: "8px 0 0", fontSize: 14 }}>{vazio}</p>}
    </div>
  );
}

function RoteiroTela({ id, minutaId, r, edital, modelo, plataforma }: { id: string; minutaId: string; r: Roteiro; edital?: string; modelo: string | null; plataforma?: string | null }) {
  const texto = { margin: "8px 0 0", fontSize: 14, lineHeight: 1.55 } as const;
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href={`/editais/${id}?etapa=minuta`} style={{ textDecoration: "none" }}>Edital</Link> › minuta-roteiro · {r.secoes.length} seções</div>
          <h1>Roteiro de submissão</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>{r.titulo_sugerido} → {edital}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <a className="botao" href={`/api/editais/${id}/minuta/${minutaId}/docx`}>Baixar em Word (.docx)</a>
          <Link className="botao secundario" href={`/editais/${id}?etapa=cronograma`}>Cronograma →</Link>
        </div>
      </header>

      <section className="caixa">
        <h2>O que o edital espera</h2>
        <p style={texto}>{r.o_que_o_edital_espera}</p>
        <div style={{ marginTop: 16 }}><Bloco titulo="Requisitos eliminatórios" itens={r.requisitos_eliminatorios} vazio="Nenhum informado." /></div>
      </section>

      {!!r.alertas.length && (
        <section className="aviso">
          <div className="rotulo" style={{ color: "var(--laranja-texto)", marginBottom: 6 }}>Alertas</div>
          {r.alertas.map((a, i) => <div key={i} style={{ marginBottom: 4 }}>{a}</div>)}
        </section>
      )}

      <section className="caixa" style={{ padding: 0 }}>
        <h2 style={{ padding: "18px 22px 0" }}>Equipe</h2>
        <div className="rolagem" style={{ marginTop: 12 }}>
          <table style={{ minWidth: 640 }}>
            <thead><tr><th scope="col" style={{ width: "26%" }}>PESSOA</th><th scope="col" style={{ width: "18%" }}>PAPEL</th><th scope="col">CONTRIBUIÇÃO</th></tr></thead>
            <tbody>
              {r.equipe.map((m, i) => <tr key={i}><th scope="row" style={{ fontWeight: 500 }}>{m.pessoa}</th><td>{m.papel}</td><td style={{ fontSize: 13, color: "var(--texto-2)" }}>{m.contribuicao}</td></tr>)}
              {!r.equipe.length && <tr><td colSpan={3} className="fraco">O match não indicou pesquisadores.</td></tr>}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "14px 22px 18px" }}><Bloco titulo="Lacunas da equipe" itens={r.lacunas_da_equipe} vazio="Nenhuma lacuna identificada." /></div>
      </section>

      {r.secoes.map((s, i) => (
        <article key={i} className="caixa" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <h2>{i + 1}. {s.secao.replace(/^\d+\s*[.)\-–]\s*/, "")}</h2>
            <span>{s.limite && <span className="tag">{s.limite}</span>}{s.quem_escreve && <span className="tag azul">{s.quem_escreve}</span>}</span>
          </div>
          <div className="grade" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <div><div className="rotulo">O que pedem</div><p style={texto}>{s.o_que_pedem}</p>{s.fonte && <p className="fraco" style={{ margin: "6px 0 0", fontSize: 12 }}>Fonte: {s.fonte}</p>}</div>
            <div><div className="rotulo">Como será avaliada</div><p style={texto}>{s.como_sera_avaliada || "O edital não liga critérios a esta seção."}</p></div>
            <div style={{ background: "var(--cartao-2)", borderTop: "2px solid var(--laranja)" }}><Bloco titulo="Perguntas para o grupo" itens={s.perguntas_orientadoras} vazio="—" /></div>
          </div>
          <div>
            <label htmlFor={`texto-${i}`}>TEXTO INICIAL (PREENCHA OS COLCHETES)</label>
            <textarea id={`texto-${i}`} readOnly defaultValue={s.texto_inicial} rows={Math.min(12, Math.max(3, Math.ceil(s.texto_inicial.length / 110)))}
              style={{ width: "100%", font: "inherit", fontFamily: "var(--mono)", fontSize: 13, lineHeight: 1.6, padding: 12, background: "var(--menu)", color: "var(--texto)", border: "1px solid var(--linha-forte)", resize: "vertical" }} />
          </div>
        </article>
      ))}

      <section className="caixa" style={{ padding: 0 }}>
        <h2 style={{ padding: "18px 22px 0" }}>Documentos a providenciar</h2>
        <div className="rolagem" style={{ marginTop: 12 }}>
          <table style={{ minWidth: 720 }}>
            <thead><tr><th scope="col" style={{ width: "34%" }}>DOCUMENTO</th><th scope="col">EXIGIDO EM</th><th scope="col">QUEM PROVIDENCIA</th><th scope="col">OBSERVAÇÃO</th></tr></thead>
            <tbody>{r.documentos.map((d, i) => <tr key={i}><th scope="row" style={{ fontWeight: 500 }}>{d.documento}</th><td style={{ fontSize: 13 }}>{d.origem}</td><td style={{ fontSize: 13 }}>{d.quem_providencia}</td><td style={{ fontSize: 13, color: "var(--texto-2)" }}>{d.observacao}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="caixa" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 18 }}>
        <div><div className="rotulo">Teto</div><p style={texto}>{r.orcamento.teto || "não informado"}</p>{r.orcamento.contrapartida && <><div className="rotulo" style={{ marginTop: 12 }}>Contrapartida</div><p style={texto}>{r.orcamento.contrapartida}</p></>}</div>
        <Bloco titulo="Itens financiáveis" itens={r.orcamento.itens_financiaveis} vazio="Não informados." />
        <Bloco titulo="Vedações" itens={r.orcamento.vedacoes} vazio="Não informadas." />
      </section>

      <section className="caixa"><Bloco titulo="Decisões do grupo antes de escrever" itens={r.pendencias} vazio="Nenhuma pendência." /></section>
      <p className="fraco" style={{ fontSize: 12 }}>Gerado por {modelo}. O roteiro orienta a escrita; o texto oficial do edital prevalece. O envio na {plataforma ?? "plataforma"} é feito pelo proponente.</p>
    </>
  );
}
