"use client";

import { useActionState } from "react";
import { enviarLink, type EstadoEntrada } from "./acoes";

export default function Entrar() {
  const [estado, acao, enviando] = useActionState<EstadoEntrada | null, FormData>(enviarLink, null);
  return (
    <div className="entrada">
      <form action={acao}>
        <div style={{ background: "#fff", padding: "8px 12px", alignSelf: "flex-start" }}>
          <img src="/logo-senai-cimatec.png" alt="SENAI CIMATEC Universidade" style={{ height: 48, display: "block" }} />
        </div>
        <div>
          <div className="rotulo">Universidade SENAI CIMATEC</div>
          <h1>Radar de Fomento</h1>
        </div>
        <div>
          <label htmlFor="email">E-MAIL INSTITUCIONAL</label>
          <input id="email" name="email" type="email" required autoComplete="email" style={{ width: "100%" }} />
        </div>
        <button className="botao" type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Receber link de acesso"}</button>
        {estado && <p role="status" style={{ margin: 0, color: estado.ok ? "var(--texto-2)" : "var(--laranja-texto)" }}>{estado.mensagem}</p>}
      </form>
    </div>
  );
}
