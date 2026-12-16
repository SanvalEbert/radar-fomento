import { redirect } from "next/navigation";
import { Estrutura } from "@/components/Estrutura";
import { FormularioImportacao } from "@/components/FormularioImportacao";
import { sessaoAtual } from "@/lib/supabase/servidor";

export const dynamic = "force-dynamic";

export default async function Importar() {
  const { papel } = await sessaoAtual();
  if (papel === "leitor") redirect("/pesquisadores");
  return (
    <Estrutura ativa="importar">
      <Conteudo />
    </Estrutura>
  );
}

async function Conteudo() {
  const { db, papel } = await sessaoAtual();
  if (papel !== "editor") return null;
  const [{ data: pessoas }, { data: docs }] = await Promise.all([
    db.from("pesquisadores").select("id, nome").order("nome"),
    db.from("documentos").select("id, nome_arquivo, tipo, status, mensagem, created_at, pesquisadores(nome)").order("created_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Inclui e atualiza registros sem duplicar</div>
          <h1>Importar Lattes e documentos</h1>
        </div>
      </header>
      <FormularioImportacao pesquisadores={pessoas ?? []} />
      <section className="caixa" style={{ padding: 0 }}>
        <div style={{ padding: "18px 22px 0" }}><h2>Histórico de importações</h2></div>
        <div className="rolagem">
          <table style={{ minWidth: 700 }}>
            <thead><tr><th scope="col">DATA</th><th scope="col">ARQUIVO</th><th scope="col">PESQUISADOR</th><th scope="col">SITUAÇÃO</th></tr></thead>
            <tbody>
              {(docs ?? []).map((d) => (
                <tr key={d.id}>
                  <td className="mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{new Date(d.created_at).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}</td>
                  <td>{d.nome_arquivo}<div className="fraco" style={{ fontSize: 12 }}>{d.mensagem}</div></td>
                  <td>{(d.pesquisadores as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                  <td><span className={`tag ${d.status === "processado" ? "azul" : d.status === "erro" || d.status === "revisao" ? "forte" : ""}`}>{d.status}</span></td>
                </tr>
              ))}
              {!docs?.length && <tr><td colSpan={4} className="fraco">Nenhuma importação ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
