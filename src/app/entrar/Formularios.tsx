"use client";

import { useActionState, useState } from "react";
import { criarConta, entrarComGoogle, entrarComSenha, recuperarSenha, type EstadoEntrada } from "./acoes";

type Modo = "entrar" | "criar" | "recuperar";

function Mensagem({ estado }: { estado: EstadoEntrada | null }) {
  if (!estado) return null;
  return <p role="status" style={{ margin: 0, color: estado.ok ? "var(--texto-2)" : "var(--laranja-texto)" }}>{estado.mensagem}</p>;
}

export function Formularios({ modoInicial, erroUrl }: { modoInicial?: string; erroUrl?: string }) {
  const [modo, setModo] = useState<Modo>(modoInicial === "criar" ? "criar" : "entrar");
  const [eEntrar, aEntrar, pEntrar] = useActionState<EstadoEntrada | null, FormData>(entrarComSenha, null);
  const [eCriar, aCriar, pCriar] = useActionState<EstadoEntrada | null, FormData>(criarConta, null);
  const [eRec, aRec, pRec] = useActionState<EstadoEntrada | null, FormData>(recuperarSenha, null);
  // Só mensagens fixas: o texto da URL nunca é exibido (evita avisos falsos em links forjados).
  const ERROS: Record<string, string> = {
    link: "O link expirou ou já foi usado. Entre de novo.",
    google: "Não foi possível entrar com Google agora. Tente de novo ou use e-mail e senha.",
    "google-inativo": "O login com Google ainda não foi ativado. Use e-mail e senha.",
  };
  const erroInicial = erroUrl ? ERROS[erroUrl] ?? null : null;

  return (
    <div className="entrada">
      <div className="entrada-caixa">
        <div className="marca-institucional">
          <img src="/logo-senai-cimatec.png" alt="Universidade SENAI CIMATEC" width={317} height={147} />
        </div>
        <div>
          <div className="rotulo">Universidade SENAI CIMATEC</div>
          <h1>Radar de Fomento</h1>
          <p className="fraco" style={{ margin: "6px 0 0", fontSize: 14 }}>
            Editais de fomento, equipe de pesquisa e minuta de proposta. Cada conta tem o próprio espaço, privado.
          </p>
        </div>
        {erroInicial && <p role="alert" style={{ margin: 0, color: "var(--laranja-texto)" }}>{erroInicial}</p>}

        <form action={entrarComGoogle}>
          <button className="botao botao-google" type="submit" style={{ width: "100%" }}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Entrar com Google
          </button>
        </form>

        <div className="divisor" role="separator"><span>ou com e-mail</span></div>

        <div role="tablist" aria-label="Acesso por e-mail" className="abas">
          <button role="tab" type="button" aria-selected={modo === "entrar"} className={modo === "entrar" ? "ativa" : ""} onClick={() => setModo("entrar")}>Entrar</button>
          <button role="tab" type="button" aria-selected={modo === "criar"} className={modo === "criar" ? "ativa" : ""} onClick={() => setModo("criar")}>Criar conta</button>
        </div>

        {modo === "entrar" && (
          <form action={aEntrar} className="campos">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" required autoComplete="email" />
            <label htmlFor="senha">Senha</label>
            <input id="senha" name="senha" type="password" required autoComplete="current-password" />
            <button className="botao" type="submit" disabled={pEntrar}>{pEntrar ? "Entrando…" : "Entrar"}</button>
            <Mensagem estado={eEntrar} />
            <button type="button" className="link" onClick={() => setModo("recuperar")}>Esqueci minha senha</button>
          </form>
        )}

        {modo === "criar" && (
          <form action={aCriar} className="campos">
            <label htmlFor="nome">Nome</label>
            <input id="nome" name="nome" required autoComplete="name" maxLength={120} />
            <label htmlFor="email-novo">E-mail</label>
            <input id="email-novo" name="email" type="email" required autoComplete="email" />
            <label htmlFor="senha-nova">Senha (mínimo 8 caracteres)</label>
            <input id="senha-nova" name="senha" type="password" required minLength={8} autoComplete="new-password" />
            <label htmlFor="confirmacao">Repita a senha</label>
            <input id="confirmacao" name="confirmacao" type="password" required minLength={8} autoComplete="new-password" />
            <button className="botao" type="submit" disabled={pCriar}>{pCriar ? "Criando…" : "Criar conta"}</button>
            <Mensagem estado={eCriar} />
          </form>
        )}

        {modo === "recuperar" && (
          <form action={aRec} className="campos">
            <label htmlFor="email-rec">E-mail da conta</label>
            <input id="email-rec" name="email" type="email" required autoComplete="email" />
            <button className="botao" type="submit" disabled={pRec}>{pRec ? "Enviando…" : "Enviar link para nova senha"}</button>
            <Mensagem estado={eRec} />
            <button type="button" className="link" onClick={() => setModo("entrar")}>Voltar para entrar</button>
          </form>
        )}

        <p className="fraco" style={{ fontSize: 12, margin: 0 }}>
          Seus dados (base de pesquisadores, editais, match e minutas) ficam visíveis só para a sua conta.
          Ao entrar, você concorda com os <a href="/termos">termos de uso</a> e a <a href="/privacidade">política de privacidade</a>.
        </p>
      </div>
    </div>
  );
}
