"use client";

import { useState } from "react";

export function AvaliacaoCandidato({ editalId, pesquisadorId, inicial }: { editalId: string; pesquisadorId: string; inicial: "correta" | "incorreta" | null }) {
  const [valor, setValor] = useState(inicial);
  const [erro, setErro] = useState(false);
  async function marcar(novo: "correta" | "incorreta") {
    const proximo = valor === novo ? null : novo;
    setValor(proximo);
    const r = await fetch(`/api/editais/${editalId}/avaliacao`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pesquisadorId, avaliacao: proximo }) });
    setErro(!r.ok);
    if (!r.ok) setValor(valor);
  }
  const estilo = (ativo: boolean) => ({ minHeight: 32, minWidth: 36, padding: "0 8px", border: `1px solid ${ativo ? "var(--laranja)" : "var(--linha-forte)"}`, background: ativo ? "var(--cartao-2)" : "transparent", color: "var(--texto)", cursor: "pointer", font: "inherit", fontSize: 12 });
  return (
    <span style={{ display: "inline-flex", gap: 4 }}>
      <button type="button" aria-pressed={valor === "correta"} aria-label="Indicação correta" style={estilo(valor === "correta")} onClick={() => marcar("correta")}>✓</button>
      <button type="button" aria-pressed={valor === "incorreta"} aria-label="Indicação incorreta" style={estilo(valor === "incorreta")} onClick={() => marcar("incorreta")}>✗</button>
      {erro && <span className="fraco" style={{ fontSize: 11 }}>não salvou</span>}
    </span>
  );
}

export function RecalcularMatch({ editalId }: { editalId: string }) {
  const [estado, setEstado] = useState<"parado" | "rodando" | "erro">("parado");
  return (
    <button className="botao secundario" type="button" disabled={estado === "rodando"} onClick={async () => {
      setEstado("rodando");
      const r = await fetch(`/api/editais/${editalId}/match`, { method: "POST" });
      if (r.ok) window.location.reload(); else setEstado("erro");
    }}>
      {estado === "rodando" ? "Recalculando…" : estado === "erro" ? "Falhou; tentar de novo" : "Recalcular candidatos"}
    </button>
  );
}
