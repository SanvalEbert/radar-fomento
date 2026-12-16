"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ETAPAS, destinoEtapa, etapaValida, type Etapa } from "@/lib/jornada";

export function Jornada({ etapa, editalId, radar = false, minuta = false, formato = "barra" }: {
  etapa?: Etapa; editalId?: string; radar?: boolean; minuta?: boolean; formato?: "menu" | "barra";
}) {
  const [atual, setAtual] = useState<Etapa | undefined>(etapa);

  useEffect(() => {
    function sincronizar() {
      const hash = window.location.hash.slice(1);
      setAtual(!minuta && editalId && ETAPAS.some((e) => e.id === hash) ? etapaValida(hash) : etapa);
    }
    sincronizar();
    window.addEventListener("hashchange", sincronizar);
    return () => window.removeEventListener("hashchange", sincronizar);
  }, [etapa, editalId, minuta]);

  return (
    <div className={formato === "menu" ? "jornada-menu" : "jornada-barra"} aria-label="Jornada de oportunidades">
      <Link href="/radar" className={radar ? "ativo" : ""} aria-current={radar ? "step" : undefined}>
        <span className="jornada-numero">01</span><span>Radar diário · Início</span>
      </Link>
      {ETAPAS.map((e, i) => {
        const ativo = !radar && atual === e.id;
        const href = destinoEtapa(e.id, editalId);
        const conteudo = <><span className="jornada-numero">0{i + 2}</span><span>{e.nome}</span></>;
        // Links nativos para âncoras do edital: preservam o scroll e o contexto.
        return editalId && !minuta ? (
          <a key={e.id} href={href} className={ativo ? "ativo" : ""} aria-current={ativo ? "step" : undefined}>{conteudo}</a>
        ) : (
          <Link key={e.id} href={href} className={ativo ? "ativo" : ""} aria-current={ativo ? "step" : undefined}>{conteudo}</Link>
        );
      })}
    </div>
  );
}
