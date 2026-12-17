import { Formularios } from "./Formularios";

const CODIGOS = new Set(["link", "google", "google-inativo"]);

export default async function Entrar({ searchParams }: { searchParams: Promise<{ modo?: string; erro?: string }> }) {
  const { modo, erro } = await searchParams;
  // Só códigos conhecidos chegam ao navegador; texto livre da URL é descartado.
  return <Formularios modoInicial={modo === "criar" ? "criar" : "entrar"} erroUrl={erro && CODIGOS.has(erro) ? erro : undefined} />;
}
