import Link from "next/link";
import { Jornada } from "@/components/Jornada";
import { NavegacaoFlutuante } from "@/components/NavegacaoFlutuante";
import type { Etapa } from "@/lib/jornada";
import { sessaoAtual } from "@/lib/supabase/servidor";

type Secao = "radar" | "pesquisadores" | "importar" | "editais" | "perfil";

export async function Estrutura({ ativa, children, etapa, editalId, minuta }: { ativa: Secao; children: React.ReactNode; etapa?: Etapa; editalId?: string; minuta?: boolean }) {
  const { user, perfil, admin } = await sessaoAtual();
  return (
    <div className="app">
      <nav className="menu" aria-label="Principal">
        <div className="marca-institucional"><img src="/logo-senai-cimatec.png" alt="Universidade SENAI CIMATEC" width={317} height={147} /></div>
        <div className="nome">Radar de Fomento</div>
        <div className="status">Pesquisa, desenvolvimento e inovação</div>
        <div className="menu-grupo">Gestão da base</div>
        <Link href="/pesquisadores" className={ativa === "pesquisadores" ? "ativo" : ""} aria-current={ativa === "pesquisadores" ? "page" : undefined}>Pesquisadores e competências</Link>
        <Link href="/importar" className={ativa === "importar" ? "ativo" : ""} aria-current={ativa === "importar" ? "page" : undefined}>Importar Lattes e documentos</Link>
        <Link href="/perfil" className={ativa === "perfil" ? "ativo" : ""} aria-current={ativa === "perfil" ? "page" : undefined}>Meu perfil e radar</Link>
        <Link href="/radar#fontes">Fontes de fomento</Link>
        <div className="rodape">
          {perfil?.nome ?? user?.email}
          {perfil?.nome && <><br />{user?.email}</>}
          <br />
          {admin ? "administrador" : "conta individual"}
          <form action="/sair" method="post"><button type="submit">Sair</button></form>
        </div>
      </nav>
      <main>
        {!user ? null : (
          <>
            {perfil && !perfil.primeiro_acesso_concluido && ativa !== "perfil" && (
              <div className="aviso" style={{ marginBottom: 16 }}>
                Bem-vindo. Complete seu perfil e escolha as fontes que quer acompanhar: <Link href="/perfil">Meu perfil e radar</Link>.
              </div>
            )}
            <Jornada radar={ativa === "radar"} etapa={ativa === "editais" ? etapa ?? "analise" : undefined} editalId={editalId} minuta={minuta} />
            {children}
            <NavegacaoFlutuante />
          </>
        )}
      </main>
    </div>
  );
}
