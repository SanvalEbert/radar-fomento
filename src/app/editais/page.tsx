import Link from "next/link";
import { Estrutura } from "@/components/Estrutura";
import { EnvioArquivo } from "@/components/EnvioArquivo";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { dataBr, indice, STATUS_EDITAL } from "@/lib/formato";

export const dynamic = "force-dynamic";

export default function Editais() {
  return <Estrutura ativa="editais"><Conteudo /></Estrutura>;
}

async function Conteudo() {
  const { db, papel } = await sessaoAtual();
  if (!papel) return null;
  const { data: editais, error } = await db
    .from("editais")
    .select("id, titulo, agencia, plataforma_submissao, prazo_submissao, status, edital_candidatos(aderencia)")
    .order("prazo_submissao", { ascending: true, nullsFirst: false });
  if (error) return <div className="aviso">Não foi possível carregar os editais: {error.message}</div>;
  const hoje = new Date().toISOString().slice(0, 10);
  return (
    <>
      <header className="cabecalho">
        <div>
          <div className="rotulo">Fase 2 · leitura, match e minuta</div>
          <h1>Editais</h1>
        </div>
      </header>
      {papel === "editor" && (
        <section className="caixa">
          <h2 style={{ marginBottom: 12 }}>Ler um edital</h2>
          <EnvioArquivo
            endpoint="/api/editais"
            rotulo="PDF DO EDITAL (OU WORD/TEXTO)"
            botao="Ler edital"
            aceita=".pdf,.docx,.txt"
            esperando="Lendo o edital e calculando os candidatos. Isso leva de 1 a 3 minutos; não feche a página."
            destino={(r) => `/editais/${r.editalId}`}
          />
        </section>
      )}
      <section className="caixa" style={{ padding: 0 }}>
        <div className="rolagem">
          <table style={{ minWidth: 760 }}>
            <thead><tr><th scope="col" style={{ width: "44%" }}>EDITAL</th><th scope="col">AGÊNCIA</th><th scope="col">PRAZO</th><th scope="col">MAIOR ADERÊNCIA</th><th scope="col">SITUAÇÃO</th></tr></thead>
            <tbody>
              {(editais ?? []).map((e) => {
                const maior = Math.max(0, ...(e.edital_candidatos ?? []).map((c: { aderencia: number }) => Number(c.aderencia)));
                const vencido = e.prazo_submissao && e.prazo_submissao < hoje;
                return (
                  <tr key={e.id}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      <Link href={`/editais/${e.id}`} style={{ color: "var(--texto)", textDecoration: "none" }}>{e.titulo}</Link>
                      <div className="fraco" style={{ fontSize: 12, fontWeight: 400 }}>{e.plataforma_submissao ?? "Plataforma não informada"}</div>
                    </th>
                    <td>{e.agencia ?? "—"}</td>
                    <td className="mono" style={{ fontSize: 13, color: vencido ? "var(--texto-3)" : undefined }}>{dataBr(e.prazo_submissao)}</td>
                    <td className="mono" style={{ fontSize: 16, color: maior >= 0.6 ? "var(--laranja-texto)" : undefined }}>{maior ? indice(maior) : "—"}</td>
                    <td><span className="tag">{STATUS_EDITAL[e.status] ?? e.status}</span></td>
                  </tr>
                );
              })}
              {!editais?.length && <tr><td colSpan={5} className="fraco">Nenhum edital lido ainda. Envie o PDF de um edital acima.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
