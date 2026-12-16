"use client";
import { mensagemAmigavel } from "@/lib/mensagens";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function RodarVarredura() {
  const router = useRouter();
  const [estado, setEstado] = useState<"livre" | "rodando">("livre");
  const [msg, setMsg] = useState<string | null>(null);
  async function rodar() {
    setEstado("rodando");
    setMsg("Visitando as fontes. Leva de 1 a 3 minutos; não feche a página.");
    try {
      const r = await fetch("/api/radar/coletar", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? `Erro ${r.status}`);
      setMsg(`${j.novas} chamadas novas, ${j.atualizadas} atualizadas${j.fontes_com_erro ? `, ${j.fontes_com_erro} fontes com erro (veja abaixo)` : ""}.`);
      router.push("/radar?consulta=ultima");
      router.refresh();
    } catch (e) {
      setMsg(`A varredura falhou: ${(e as Error).message}`);
    } finally {
      setEstado("livre");
    }
  }
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <button className="botao" onClick={rodar} disabled={estado === "rodando"}>{estado === "rodando" ? "Varrendo…" : "Nova consulta"}</button>
      {msg && <span className="fraco" role="status" style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}

export function AcoesOportunidade({ id, status, editalId, mensagem }: { id: string; status: string; editalId: string | null; mensagem?: string | null }) {
  const router = useRouter();
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (editalId) return <a className="botao secundario" href={`/editais/${editalId}`}>Abrir edital</a>;
  async function ler() {
    setLendo(true);
    setErro(null);
    try {
      const r = await fetch(`/api/radar/${id}/ler`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? `Erro ${r.status}`);
      router.push(`/editais/${j.editalId}`);
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setLendo(false);
      router.refresh();
    }
  }
  async function mudar(novo: "nova" | "descartada") {
    await fetch(`/api/radar/${id}/status`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: novo }) });
    router.refresh();
  }
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      {status === "descartada" ? (
        <button className="botao secundario" onClick={() => mudar("nova")}>Restaurar</button>
      ) : (
        <>
          <button className="botao" onClick={ler} disabled={lendo}>{lendo ? "Lendo… (1 a 3 min)" : "Ler edital"}</button>
          <button className="botao secundario" onClick={() => mudar("descartada")} disabled={lendo}>Descartar</button>
        </>
      )}
      {!lendo && (erro || mensagem) && <span style={{ color: "var(--laranja-texto)", fontSize: 12, flexBasis: "100%", maxWidth: 280 }} role="alert">{erro || mensagem}</span>}
    </div>
  );
}
