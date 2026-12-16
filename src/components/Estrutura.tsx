import Link from "next/link";
import { Jornada } from "@/components/Jornada";
import { NavegacaoFlutuante } from "@/components/NavegacaoFlutuante";
import type { Etapa } from "@/lib/jornada";
import { sessaoAtual } from "@/lib/supabase/servidor";

type Secao = "radar" | "pesquisadores" | "importar" | "editais";

export async function Estrutura({ ativa, children, etapa, editalId, minuta }: { ativa: Secao; children: React.ReactNode; etapa?: Etapa; editalId?: string; minuta?: boolean }) {
  const { user, papel } = await sessaoAtual();
  return (
    <div className="app">
      <nav className="menu" aria-label="Principal">
        <div className="logo"><img src="/logo-senai-cimatec.png" alt="SENAI CIMATEC Universidade" /></div>
        <div className="nome">Radar de Fomento</div>
        <div className="status">Pesquisa, desenvolvimento e inovação</div>
        <div className="menu-grupo">Fluxo de oportunidades</div>
        <Jornada formato="menu" radar={ativa === "radar"} etapa={ativa === "editais" ? etapa ?? "analise" : undefined} editalId={editalId} minuta={minuta} />
        <div className="menu-grupo">Gestão da base</div>
        <Link href="/pesquisadores" className={ativa === "pesquisadores" ? "ativo" : ""} aria-current={ativa === "pesquisadores" ? "page" : undefined}>Pesquisadores e competências</Link>
        {papel === "editor" && (
          <Link href="/importar" className={ativa === "importar" ? "ativo" : ""} aria-current={ativa === "importar" ? "page" : undefined}>Importar Lattes e documentos</Link>
        )}
        <Link href="/radar#fontes">Fontes de fomento</Link>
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
          <>
            {(ativa === "radar" || ativa === "editais") && <Jornada radar={ativa === "radar"} etapa={ativa === "editais" ? etapa ?? "analise" : undefined} editalId={editalId} minuta={minuta} />}
            {children}
            <NavegacaoFlutuante />
          </>
        )}
      </main>
    </div>
  );
}
