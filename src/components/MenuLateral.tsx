"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Marca } from "@/components/Marca";

/**
 * Menu principal. Em telas a partir de 850 px fica fixo na lateral. Abaixo disso vira uma barra
 * superior compacta com a marca e um botão que abre o menu por cima do conteúdo.
 */
export function MenuLateral({ children }: { children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname();

  useEffect(() => { setAberto(false); }, [caminho]);
  useEffect(() => {
    if (!aberto) return;
    const fechar = (ev: KeyboardEvent) => { if (ev.key === "Escape") setAberto(false); };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [aberto]);

  return (
    <>
      <div className="barra-movel">
        <Link href="/radar" className="barra-movel-marca" aria-label="Radar de Fomento: início"><Marca tamanho={30} /></Link>
        <button type="button" className="barra-movel-botao" aria-expanded={aberto} aria-controls="menu-principal" onClick={() => setAberto((a) => !a)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            {aberto ? <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />}
          </svg>
          {aberto ? "Fechar" : "Menu"}
        </button>
      </div>
      {aberto && <div className="menu-fundo" onClick={() => setAberto(false)} aria-hidden="true" />}
      <nav id="menu-principal" className={aberto ? "menu aberto" : "menu"} aria-label="Principal">
        {children}
      </nav>
    </>
  );
}
