"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { preencherDestino } from "@/lib/destino";

interface Props {
  endpoint: string;
  rotulo: string;
  botao: string;
  aceita: string;
  esperando: string;
  /** Endereço para onde ir depois do envio; {campo} é trocado pelo valor que a API devolveu. */
  destino: string;
}

export function EnvioArquivo({ endpoint, rotulo, botao, aceita, esperando, destino }: Props) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();
  const id = `arquivo-${endpoint.replace(/\W/g, "")}`;

  async function enviar() {
    if (!arquivo) return setErro("Escolha um arquivo.");
    setEnviando(true);
    setErro(null);
    const form = new FormData();
    form.append("arquivo", arquivo);
    try {
      const r = await fetch(endpoint, { method: "POST", body: form });
      const json = await r.json().catch(() => ({ erro: "Resposta inválida do servidor." }));
      if (!r.ok) throw new Error(json.erro ?? "Falha no envio.");
      router.push(preencherDestino(destino, json));
      router.refresh();
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <div className="filtros">
      <div style={{ flex: "1 1 320px" }}>
        <label htmlFor={id}>{rotulo}</label>
        <input id={id} type="file" accept={aceita} onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); setErro(null); }} style={{ width: "100%", paddingTop: 10 }} />
      </div>
      <button className="botao" type="button" onClick={enviar} disabled={enviando}>{enviando ? "Processando…" : botao}</button>
      {enviando && <p role="status" style={{ margin: 0, width: "100%", color: "var(--texto-2)" }}>{esperando}</p>}
      {erro && <p role="alert" style={{ margin: 0, width: "100%", color: "var(--laranja-texto)" }}>{erro}</p>}
    </div>
  );
}
