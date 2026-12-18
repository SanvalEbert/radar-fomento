import { Estrutura } from "@/components/Estrutura";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { salvarPerfil } from "./acoes";

export const dynamic = "force-dynamic";

type Busca = { salvo?: string; erro?: string; "bem-vindo"?: string };

export default async function Perfil({ searchParams }: { searchParams: Promise<Busca> }) {
  const busca = await searchParams;
  return <Estrutura ativa="perfil"><Conteudo busca={busca} /></Estrutura>;
}

async function Conteudo({ busca }: { busca: Busca }) {
  const { db, perfil, user } = await sessaoAtual();
  if (!user || !perfil) return <div className="aviso">Não foi possível carregar seu perfil. Saia e entre de novo.</div>;
  const mes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia", year: "numeric", month: "2-digit" }).format(new Date());
  const [{ data: fontes }, { data: uso }, { count: pesquisadores }] = await Promise.all([
    db.from("fontes").select("id, nome, agencia, observacao").eq("ativa", true).order("id"),
    db.from("uso_mensal").select("leituras, minutas").eq("mes", mes).maybeSingle(),
    db.from("pesquisadores").select("id", { count: "exact", head: true }),
  ]);
  const desligadas = new Set(perfil.fontes_desligadas ?? []);

  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Sua conta</div>
          <h1>Meu perfil e radar</h1>
          <p className="fraco" style={{ marginTop: 6, fontSize: 14, maxWidth: 680 }}>
            Tudo o que você faz aqui (base de pesquisadores, editais lidos, match e minutas) fica visível só para a sua conta.
            As chamadas de fomento são coletadas uma vez por dia para todos; você escolhe quais fontes aparecem no seu radar.
          </p>
        </div>
      </header>

      {busca["bem-vindo"] && <div className="aviso" style={{ marginBottom: 16 }}>Conta criada. Confira seus dados e escolha as fontes que quer acompanhar.</div>}
      {busca.salvo && <div className="aviso" role="status" style={{ marginBottom: 16 }}>Perfil salvo.</div>}
      {busca.erro && <div className="aviso" role="alert" style={{ marginBottom: 16, color: "var(--laranja-texto)" }}>{busca.erro}</div>}

      <form action={salvarPerfil}>
        <section className="caixa campos" style={{ display: "grid", gap: 8, maxWidth: 560 }}>
          <h2 style={{ margin: "0 0 4px" }}>Dados</h2>
          <label htmlFor="nome">Nome</label>
          <input id="nome" name="nome" defaultValue={perfil.nome ?? ""} required maxLength={120} autoComplete="name" />
          <label htmlFor="instituicao">Instituição</label>
          <input id="instituicao" name="instituicao" defaultValue={perfil.instituicao ?? ""} maxLength={160} placeholder="Ex.: universidade ou instituto de pesquisa" />
          <p className="fraco" style={{ fontSize: 13, margin: "4px 0 0" }}>E-mail de acesso: {perfil.email}</p>
        </section>

        <section className="caixa">
          <h2 style={{ marginTop: 0 }}>Fontes do meu radar</h2>
          <p className="fraco" style={{ fontSize: 13, marginTop: 0 }}>Desmarque as fontes que não interessam. Elas somem do seu radar e dos seus avisos; para as outras contas nada muda.</p>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            <legend className="sr">Fontes acompanhadas</legend>
            {(fontes ?? []).map((f) => (
              <label key={f.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", minHeight: 44 }}>
                <input type="checkbox" name="fonte" value={f.id} defaultChecked={!desligadas.has(f.id as number)} style={{ marginTop: 3, width: 18, height: 18 }} />
                <span><strong>{f.agencia}</strong><br /><span className="fraco" style={{ fontSize: 12 }}>{f.nome}</span></span>
              </label>
            ))}
          </fieldset>
        </section>

        <button className="botao" type="submit">Salvar perfil e radar</button>
      </form>

      <section className="caixa" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>Uso neste mês</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
          {[["Editais lidos", uso?.leituras ?? 0], ["Minutas geradas", uso?.minutas ?? 0], ["Pesquisadores na sua base", pesquisadores ?? 0]].map(([r, v]) => (
            <div key={r as string}><div className="rotulo">{r}</div><div className="mono" style={{ fontSize: 26 }}>{v}</div></div>
          ))}
        </div>
        <p className="fraco" style={{ fontSize: 12, marginBottom: 0 }}>Sem limite de uso por enquanto. A contagem serve para acompanhar o custo do serviço.</p>
      </section>
    </>
  );
}
