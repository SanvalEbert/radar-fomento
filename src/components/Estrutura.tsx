import Link from "next/link";
import { Jornada } from "@/components/Jornada";
import { NavegacaoFlutuante } from "@/components/NavegacaoFlutuante";
import type { Etapa } from "@/lib/jornada";
import { sessaoAtual } from "@/lib/supabase/servidor";
import { Marca } from "@/components/Marca";
import { MenuLateral } from "@/components/MenuLateral";

type Secao = "radar" | "pesquisadores" | "importar" | "editais" | "perfil";

export async function Estrutura({ ativa, children, etapa, editalId, minuta }: { ativa: Secao; children: React.ReactNode; etapa?: Etapa; editalId?: string; minuta?: boolean }) {
  const { db, user, perfil, admin } = await sessaoAtual();
  const { data: emTrabalho } = user && ativa === "editais" || user && ativa === "radar"
    ? await db.from("editais").select("id, titulo").not("status", "in", "(descartado,encerrado)").order("prazo_submissao", { ascending: true, nullsFirst: false })
    : { data: null };
  const editalAtual = editalId ? (emTrabalho ?? []).find((e) => e.id === editalId) ?? (await db.from("editais").select("id, titulo").eq("id", editalId).maybeSingle()).data : null;
  return (
    <div className="app">
      <MenuLateral>
        <Link href="/radar" className="menu-marca" aria-label="Radar de Fomento: início"><Marca tamanho={38} subtitulo="editais e propostas" /></Link>
        <div className="menu-grupo">Gestão da base</div>
        <Link href="/pesquisadores" className={ativa === "pesquisadores" ? "ativo" : ""} aria-current={ativa === "pesquisadores" ? "page" : undefined}>Pesquisadores e competências</Link>
        <Link href="/importar" className={ativa === "importar" ? "ativo" : ""} aria-current={ativa === "importar" ? "page" : undefined}>Importar Lattes e documentos</Link>
        <Link href="/perfil" className={ativa === "perfil" ? "ativo" : ""} aria-current={ativa === "perfil" ? "page" : undefined}>Meu perfil e radar</Link>
        <Link href="/radar#fontes">Fontes de fomento</Link>
        <div className="menu-grupo">Manual do usuário</div>
        <Link href="/manual">Como usar o radar</Link>
        <div className="rodape">
          {perfil?.nome ?? user?.email}
          {perfil?.nome && <><br />{user?.email}</>}
          <br />
          {admin ? "administrador" : "conta individual"}
          <form action="/sair" method="post"><button type="submit">Sair</button></form>
        </div>
      </MenuLateral>
      <main>
        {!user ? null : (
          <>
            {perfil && !perfil.primeiro_acesso_concluido && ativa !== "perfil" && (
              <div className="aviso" style={{ marginBottom: 16 }}>
                Bem-vindo. Complete seu perfil e escolha as fontes que quer acompanhar: <Link href="/perfil">Meu perfil e radar</Link>.
              </div>
            )}
            <Jornada radar={ativa === "radar"} etapa={ativa === "editais" ? etapa ?? "analise" : undefined} editalId={editalAtual ? editalId : undefined} editalTitulo={editalAtual?.titulo} editais={(emTrabalho ?? []) as { id: string; titulo: string }[]} minuta={minuta} />
            {children}
            <NavegacaoFlutuante />
          </>
        )}
      </main>
    </div>
  );
}
