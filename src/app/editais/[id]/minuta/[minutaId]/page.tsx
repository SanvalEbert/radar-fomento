import Link from "next/link";
import { notFound } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { sessaoAtual } from "@/lib/supabase/servidor";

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
  const secoes = m.secoes as Secao[];
  const prontas = secoes.filter((s) => s.situacao === "pronta").length;
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo"><Link href={`/editais/${id}#minuta`} style={{ textDecoration: "none" }}>Edital</Link> › minuta · {prontas} de {secoes.length} seções prontas</div>
          <h1>Minuta de submissão</h1>
          <p style={{ margin: "8px 0 0", color: "var(--texto-2)" }}>{m.titulo_projeto} → {m.editais?.titulo}</p>
        </div>
        <Link className="botao secundario" href={`/editais/${id}#cronograma`}>Ver cronograma e alertas →</Link>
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
