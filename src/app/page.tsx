import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Marca } from "@/components/Marca";
import { supabaseServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = {
  title: "Radar de Fomento",
  description: "Radar de Fomento: chamadas de fomento abertas, leitura de editais, pesquisadores candidatos, roteiro da proposta e cronograma de submissão.",
};

const ETAPAS = [
  ["01", "Radar diário", "Chamadas abertas de agências nacionais, FAPs e programas internacionais, com triagem pela base de pesquisadores."],
  ["02", "Análise de editais", "Resumo, requisitos, anexos e produtos da pesquisa extraídos do edital."],
  ["03", "Pesquisadores candidatos", "Regras de equipe do edital e time sugerido a partir das competências da base."],
  ["04", "Minutas de submissão", "Roteiro da proposta em Word, seção por seção, conforme o formulário do edital."],
  ["05", "Cronograma e alertas", "Plano interno de preparação, agenda .ics e avisos diários por e-mail."],
];

/** Página inicial pública: quem já entrou vai direto ao radar. */
export default async function Inicio() {
  const db = await supabaseServidor();
  const { data: { user } } = await db.auth.getUser();
  if (user) redirect("/radar");

  return (
    <div className="ajuda-pagina">
      <header className="ajuda-topo">
        <Link href="/" className="barra-movel-marca" aria-label="Radar de Fomento"><Marca tamanho={38} /></Link>
        <Link href="/entrar" className="botao">Entrar</Link>
      </header>
      <section className="inicio-chamada">
        <h1>Radar de Fomento</h1>
        <p>Do edital aberto à proposta submetida: o Radar de Fomento acompanha as chamadas de fomento à pesquisa, lê cada edital e indica quem da sua base de pesquisadores pode compor a equipe.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/entrar?modo=criar" className="botao">Criar conta</Link>
          <Link href="/manual" className="botao secundario">Manual do usuário</Link>
        </div>
      </section>
      <ol className="inicio-etapas">
        {ETAPAS.map(([n, t, d]) => (
          <li key={n}><b>{n}</b><strong>{t}</strong><span>{d}</span></li>
        ))}
      </ol>
      <footer className="fraco ajuda-rodape">
        Radar de Fomento · <Link href="/privacidade">Política de privacidade</Link> · <Link href="/termos">Termos de uso</Link> · <Link href="/manual">Manual do usuário</Link> · Contato: sanvalebert@gmail.com
      </footer>
    </div>
  );
}
