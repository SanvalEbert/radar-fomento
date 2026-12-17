import Link from "next/link";

/** Moldura das páginas públicas (sem login): política de privacidade e termos de uso. */
export function PaginaPublica({ titulo, atualizada, children }: { titulo: string; atualizada: string; children: React.ReactNode }) {
  return (
    <div className="pagina-publica">
      <header>
        <Link href="/entrar" className="marca-institucional" style={{ display: "inline-block", width: 180 }}>
          <img src="/logo-senai-cimatec.png" alt="Universidade SENAI CIMATEC" width={317} height={147} />
        </Link>
        <div className="rotulo" style={{ marginTop: 16 }}>Radar de Fomento</div>
        <h1>{titulo}</h1>
        <p className="fraco" style={{ fontSize: 13 }}>Última atualização: {atualizada}</p>
      </header>
      <article>{children}</article>
      <footer className="fraco" style={{ fontSize: 13, marginTop: 32 }}>
        <Link href="/privacidade">Política de privacidade</Link> · <Link href="/termos">Termos de uso</Link> · <Link href="/entrar">Entrar</Link>
      </footer>
    </div>
  );
}
