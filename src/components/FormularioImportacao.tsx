"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface Resultado { arquivo: string; status: string; mensagem: string }

export function FormularioImportacao({ pesquisadores }: { pesquisadores: { id: string; nome: string }[] }) {
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [pesquisadorId, setPesquisadorId] = useState("");
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function enviar() {
    if (!arquivos.length) {
      setErro("Escolha ao menos um arquivo.");
      return;
    }
    setEnviando(true);
    setErro(null);
    const form = new FormData();
    arquivos.forEach((a) => form.append("arquivos", a));
    if (pesquisadorId) form.append("pesquisadorId", pesquisadorId);
    try {
      const r = await fetch("/api/importar", { method: "POST", body: form });
      const json = await r.json();
      if (!r.ok) throw new Error(json.erro ?? "Falha na importação.");
      setResultados(json.resultados);
      setArquivos([]);
      if (entrada.current) entrada.current.value = "";
      router.refresh();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const cor = (s: string) => (s === "processado" ? "var(--azul-claro)" : s === "duplicado" ? "var(--texto-3)" : "var(--laranja-texto)");

  return (
    <section className="caixa" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        className={`soltar ${arrastando ? "ativo" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); setArquivos([...e.dataTransfer.files]); setErro(null); }}
      >
        <p style={{ margin: "0 0 12px" }}>Arraste os arquivos para cá ou</p>
        <label htmlFor="arquivos" className="botao secundario" style={{ display: "inline-flex", fontFamily: "inherit", fontSize: 15, color: "var(--texto)", margin: 0 }}>Escolher arquivos</label>
        <input id="arquivos" ref={entrada} className="sr" type="file" multiple accept=".xml,.zip,.xlsx,.pdf,.docx,.txt"
          onChange={(e) => { setArquivos([...(e.target.files ?? [])]); setErro(null); }} />
        <p className="fraco" style={{ fontSize: 13, margin: "12px 0 0" }}>Lattes (.xml ou .zip exportado da Plataforma Lattes), planilha no modelo da base (.xlsx), PDF, Word (.docx) ou texto. Até 20 MB por arquivo.</p>
        {!!arquivos.length && <p className="mono" style={{ fontSize: 13, margin: "12px 0 0" }}>{arquivos.map((a) => a.name).join(" · ")}</p>}
      </div>
      <div className="filtros">
        <div style={{ flex: "1 1 320px" }}>
          <label htmlFor="pesquisador">PESQUISADOR DO DOCUMENTO (OPCIONAL, PARA PDF E WORD)</label>
          <select id="pesquisador" value={pesquisadorId} onChange={(e) => setPesquisadorId(e.target.value)} style={{ width: "100%" }}>
            <option value="">Identificar automaticamente pelo texto</option>
            {pesquisadores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <button className="botao" type="button" onClick={enviar} disabled={enviando}>{enviando ? "Importando…" : "Importar"}</button>
      </div>
      {erro && <p role="alert" style={{ margin: 0, color: "var(--laranja-texto)" }}>{erro}</p>}
      {!!resultados.length && (
        <div role="status">
          {resultados.map((r) => (
            <div key={r.arquivo} style={{ borderTop: "1px solid var(--linha)", padding: "10px 0" }}>
              <span className="mono" style={{ fontSize: 12, color: cor(r.status) }}>{r.status.toUpperCase()}</span> · <b>{r.arquivo}</b>
              <div style={{ fontSize: 14, color: "var(--texto-2)", marginTop: 2 }}>{r.mensagem}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
