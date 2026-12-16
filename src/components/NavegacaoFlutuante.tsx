"use client";

import Link from "next/link";

export function NavegacaoFlutuante() {
  function rolar(final: boolean) {
    const comportamento = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    window.scrollTo({ top: final ? document.documentElement.scrollHeight : 0, behavior: comportamento });
  }

  return (
    <nav className="navegacao-flutuante" aria-label="Atalhos de navegação">
      <Link href="/radar" title="Início — Radar diário" aria-label="Início — Radar diário">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m3 10 9-7 9 7v10H15v-6H9v6H3z" strokeLinejoin="round"/></svg>
      </Link>
      <button type="button" onClick={() => rolar(false)} title="Voltar ao topo" aria-label="Voltar ao topo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      <button type="button" onClick={() => rolar(true)} title="Ir ao final" aria-label="Ir ao final">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 4v16m-7-7 7 7 7-7" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </nav>
  );
}
