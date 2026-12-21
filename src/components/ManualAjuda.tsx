"use client";

import { useMemo, useState } from "react";
import type { SecaoAjuda } from "@/lib/ajuda";

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Índice lateral, busca e conteúdo do manual. A busca esconde as seções que não contêm todos os termos. */
export function ManualAjuda({ secoes }: { secoes: SecaoAjuda[] }) {
  const [busca, setBusca] = useState("");
  const termos = useMemo(() => semAcento(busca).split(/\s+/).filter((t) => t.length > 1), [busca]);
  const visiveis = useMemo(() => new Set(secoes.filter((s) => termos.every((t) => s.texto.includes(t))).map((s) => s.id)), [secoes, termos]);

  return (
    <div className="ajuda">
      <aside className="ajuda-indice" aria-label="Índice do manual">
        <label htmlFor="busca-manual">Buscar no manual</label>
        <input id="busca-manual" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="ex.: aderência, prazo, .ics" />
        {termos.length > 0 && <p className="fraco" style={{ fontSize: 12, margin: "6px 0 0" }} aria-live="polite">{visiveis.size} de {secoes.length} seções</p>}
        <nav>
          <ol>
            {secoes.filter((s) => visiveis.has(s.id)).map((s) => (
              <li key={s.id}><a href={`#${s.id}`}><span className="jornada-numero">{s.numero.padStart(2, "0")}</span> {s.titulo}</a></li>
            ))}
          </ol>
        </nav>
        <button type="button" className="botao secundario" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
      </aside>
      <div className="ajuda-conteudo">
        {secoes.map((s) => (
          <section key={s.id} id={s.id} hidden={!visiveis.has(s.id)} className="ajuda-secao">
            <h2><span className="jornada-numero">{s.numero}.</span> {s.titulo}</h2>
            <div dangerouslySetInnerHTML={{ __html: s.html }} />
          </section>
        ))}
        {visiveis.size === 0 && <p className="fraco">Nenhuma seção contém todos os termos buscados.</p>}
      </div>
    </div>
  );
}
