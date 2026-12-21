import Link from "next/link";
import { Marca } from "@/components/Marca";

/** Moldura das páginas públicas (sem login): política de privacidade e termos de uso. */
export function PaginaPublica({ titulo, atualizada, children }: { titulo: string; atualizada: string; children: React.ReactNode }) {
  return (
    <div className="pagina-publica">
      <header>
        <Link href="/entrar" className="menu-marca" style={{ display: "inline-block" }} aria-label="Radar de Fomento: entrar"><Marca /></Link>
        <h1>{titulo}</h1>
        <p className="fraco" style={{ fontSize: 13 }}>Última atualização: {atualizada}</p>
      </header>
      <article>{children}</article>
      <footer className="fraco" style={{ fontSize: 13, marginTop: 32 }}>
        <Link href="/privacidade">Política de privacidade</Link> · <Link href="/termos">Termos de uso</Link> · <Link href="/manual">Manual do usuário</Link> · <Link href="/entrar">Entrar</Link>
      </footer>
    </div>
  );
}
