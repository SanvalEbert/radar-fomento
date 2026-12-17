import { Formularios } from "./Formularios";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ modo?: string; erro?: string }> }) {
  const { modo, erro } = await searchParams;
  return <Formularios modoInicial={modo} erroUrl={erro?.slice(0, 200)} />;
}
