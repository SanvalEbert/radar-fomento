"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ETAPAS, destinoEtapa, type Etapa } from "@/lib/jornada";

const AJUDA: Record<string, string> = { radar: "secao-4", analise: "secao-5", match: "secao-6", minuta: "secao-7", cronograma: "secao-8" };

const CHAVE = "radar-fomento:edital-atual";
interface EditalCurto { id: string; titulo: string }
const TODOS = "__todos__";

/**
 * Barra da jornada. A pessoa pode trabalhar vários editais: o seletor troca o edital em trabalho
 * ou abre a visão de todos os editais na etapa atual (time de cada um, minutas, agenda unificada).
 * O último edital aberto fica lembrado neste navegador.
 */
export function Jornada({ etapa, editalId, editalTitulo, editais = [], radar = false }: {
  etapa?: Etapa; editalId?: string; editalTitulo?: string; editais?: EditalCurto[]; radar?: boolean; minuta?: boolean;
}) {
  const router = useRouter();
  const [lembrado, setLembrado] = useState<EditalCurto | null>(null);

  useEffect(() => {
    try {
      if (editalId && editalTitulo) localStorage.setItem(CHAVE, JSON.stringify({ id: editalId, titulo: editalTitulo }));
      else if (radar) {
        const salvo = localStorage.getItem(CHAVE);
        if (salvo) setLembrado(JSON.parse(salvo) as EditalCurto);
      }
    } catch { /* armazenamento indisponível: segue sem lembrar */ }
  }, [editalId, editalTitulo, radar]);

  // Em telas estreitas a barra rola na horizontal: mantém a etapa atual visível.
  useEffect(() => {
    const barra = document.querySelector<HTMLElement>(".jornada-barra");
    const ativo = barra?.querySelector<HTMLElement>("a.ativo");
    if (barra && ativo && barra.scrollWidth > barra.clientWidth) barra.scrollLeft = ativo.offsetLeft - barra.offsetLeft - 12;
  }, [etapa, radar]);

  // No radar, as etapas levam ao último edital aberto; na visão de todos, ficam na visão de todos.
  const alvo = editalId ?? (radar ? lembrado?.id : undefined);
  const etapaAtual = etapa && !radar ? etapa : "analise";
  const opcoes = editalId && !editais.some((e) => e.id === editalId) && editalTitulo ? [{ id: editalId, titulo: editalTitulo }, ...editais] : editais;

  return (
    <div className="jornada">
      <nav className="jornada-barra" aria-label="Jornada de oportunidades">
        <Link href="/radar" className={radar ? "ativo" : ""} aria-current={radar ? "step" : undefined}>
          <span className="jornada-numero">01</span><span>Radar diário · Início</span>
        </Link>
        {ETAPAS.map((e, i) => {
          const ativo = !radar && etapa === e.id;
          return (
            <Link key={e.id} href={destinoEtapa(e.id, alvo)} className={ativo ? "ativo" : ""} aria-current={ativo ? "step" : undefined}>
              <span className="jornada-numero">0{i + 2}</span><span>{e.nome}</span>
            </Link>
          );
        })}
      </nav>
      <div className="jornada-edital">
        <a className="jornada-ajuda" href={`/manual#${AJUDA[radar ? "radar" : etapa ?? "analise"]}`} target="_blank" rel="noreferrer">Manual: como usar esta etapa</a>
      {opcoes.length > 0 && (
        <>
          <label htmlFor="edital-em-trabalho" className="rotulo" style={{ margin: 0 }}>Edital em trabalho</label>
          <select
            id="edital-em-trabalho"
            value={editalId ?? (radar ? lembrado?.id ?? TODOS : TODOS)}
            onChange={(ev) => router.push(ev.target.value === TODOS ? destinoEtapa(etapaAtual) : destinoEtapa(etapaAtual, ev.target.value))}
          >
            <option value={TODOS}>Todos os editais ({editais.length})</option>
            {opcoes.map((e) => <option key={e.id} value={e.id}>{e.titulo.length > 90 ? `${e.titulo.slice(0, 88)}…` : e.titulo}</option>)}
          </select>
        </>
      )}
      </div>
    </div>
  );
}
