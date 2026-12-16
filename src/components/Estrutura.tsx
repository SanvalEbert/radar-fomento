import Link from "next/link";
import { sessaoAtual } from "@/lib/supabase/servidor";

type Secao = "pesquisadores" | "importar";

export async function Estrutura({ ativa, children }: { ativa: Secao; children: React.ReactNode }) {
  const { user, papel } = await sessaoAtual();
  return (
    <div className="app">
      <nav className="menu" aria-label="Principal">
        <div className="logo"><img src="/logo-senai-cimatec.png" alt="SENAI CIMATEC Universidade" /></div>
        <div className="nome">Radar de Fomento</div>
        <div className="status">● fase 1 · base de pesquisadores</div>
        <Link href="/pesquisadores" className={ativa === "pesquisadores" ? "ativo" : ""} aria-current={ativa === "pesquisadores" ? "page" : undefined}>Pesquisadores</Link>
        {papel === "editor" && (
          <Link href="/importar" className={ativa === "importar" ? "ativo" : ""} aria-current={ativa === "importar" ? "page" : undefined}>Importar Lattes e documentos</Link>
        )}
        <span className="item">Radar de editais<small>FASE 3</small></span>
        <span className="item">Edital e candidatos<small>FASE 2</small></span>
        <span className="item">Minuta de submissão<small>FASE 2</small></span>
        <div className="rodape">
          {user?.email}
          <br />
          {papel ? `perfil: ${papel}` : "sem acesso aos dados"}
          <form action="/sair" method="post"><button type="submit">Sair</button></form>
        </div>
      </nav>
      <main>
        {!papel ? (
          <div className="aviso">
            O e-mail {user?.email} ainda não está cadastrado como membro do Radar de Fomento. Peça a um editor para incluir você.
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
