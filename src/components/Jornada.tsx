"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ETAPAS, destinoEtapa, type Etapa } from "@/lib/jornada";

const CHAVE = "radar-fomento:edital-atual";
interface EditalAtual { id: string; titulo: string }

/**
 * Barra da jornada. Lembra o edital em trabalho (neste navegador), para que as etapas
 * levem direto a ele mesmo quando a pessoa está no radar ou em outra página.
 */
export function Jornada({ etapa, editalId, editalTitulo, radar = false }: {
  etapa?: Etapa; editalId?: string; editalTitulo?: string; radar?: boolean; minuta?: boolean;
}) {
  const [atual, setAtual] = useState<EditalAtual | null>(editalId && editalTitulo ? { id: editalId, titulo: editalTitulo } : null);

  useEffect(() => {
    try {
      if (editalId && editalTitulo) localStorage.setItem(CHAVE, JSON.stringify({ id: editalId, titulo: editalTitulo }));
      else if (!editalId) {
        const salvo = localStorage.getItem(CHAVE);
        if (salvo) setAtual(JSON.parse(salvo) as EditalAtual);
      }
    } catch { /* armazenamento indisponível: segue sem lembrar */ }
  }, [editalId, editalTitulo]);

  const id = editalId ?? atual?.id;
  return (
    <div className="jornada">
      <nav className="jornada-barra" aria-label="Jornada de oportunidades">
        <Link href="/radar" className={radar ? "ativo" : ""} aria-current={radar ? "step" : undefined}>
          <span className="jornada-numero">01</span><span>Radar diário · Início</span>
        </Link>
        {ETAPAS.map((e, i) => {
          const ativo = !radar && etapa === e.id;
          return (
            <Link key={e.id} href={destinoEtapa(e.id, id)} className={ativo ? "ativo" : ""} aria-current={ativo ? "step" : undefined}>
              <span className="jornada-numero">0{i + 2}</span><span>{e.nome}</span>
            </Link>
          );
        })}
      </nav>
      {atual && (
        <p className="jornada-edital">
          <span className="rotulo">Edital em trabalho</span>{" "}
          <Link href={destinoEtapa(etapa && !radar ? etapa : "analise", atual.id)}>{atual.titulo}</Link>
          {" · "}<Link href="/editais" className="fraco">trocar de edital</Link>
        </p>
      )}
    </div>
  );
}
