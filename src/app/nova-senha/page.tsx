"use client";

import { useActionState } from "react";
import { definirNovaSenha, type EstadoEntrada } from "../entrar/acoes";

export default function NovaSenha() {
  const [estado, acao, enviando] = useActionState<EstadoEntrada | null, FormData>(definirNovaSenha, null);
  return (
    <div className="entrada">
      <form action={acao} className="entrada-caixa campos">
        <h1>Nova senha</h1>
        <label htmlFor="senha">Nova senha (mínimo 8 caracteres)</label>
        <input id="senha" name="senha" type="password" required minLength={8} autoComplete="new-password" />
        <label htmlFor="confirmacao">Repita a senha</label>
        <input id="confirmacao" name="confirmacao" type="password" required minLength={8} autoComplete="new-password" />
        <button className="botao" type="submit" disabled={enviando}>{enviando ? "Salvando…" : "Salvar e entrar"}</button>
        {estado && <p role="status" style={{ margin: 0, color: estado.ok ? "var(--texto-2)" : "var(--laranja-texto)" }}>{estado.mensagem}</p>}
      </form>
    </div>
  );
}
