import type { Metadata } from "next";
import Link from "next/link";
import { Marca } from "@/components/Marca";
import { ManualAjuda } from "@/components/ManualAjuda";
import { secoesDoManual } from "@/lib/ajuda";

export const metadata: Metadata = {
  title: "Manual do usuário · Radar de Fomento",
  description: "Como usar o Radar de Fomento: radar diário de chamadas, análise de editais, pesquisadores candidatos, minuta-roteiro e cronograma.",
};
export const dynamic = "force-static";

/** Manual do usuário, público (sem login). O texto fica em src/conteudo/manual.md e as telas em public/manual. */
export default function Manual() {
  const { titulo, secoes } = secoesDoManual();
  return (
    <div className="ajuda-pagina">
      <header className="ajuda-topo">
        <Link href="/radar" className="barra-movel-marca" aria-label="Radar de Fomento: início"><Marca tamanho={34} subtitulo="manual do usuário" /></Link>
        <Link href="/radar" className="botao secundario">Abrir o sistema</Link>
      </header>
      <div className="ajuda-titulo">
        <div className="rotulo">Radar de Fomento</div>
        <h1>{titulo.replace(/^Radar de Fomento:\s*/i, "").replace(/^./, (c) => c.toUpperCase())}</h1>
      </div>
      <ManualAjuda secoes={secoes} />
      <footer className="fraco ajuda-rodape">
        <Link href="/privacidade">Política de privacidade</Link> · <Link href="/termos">Termos de uso</Link> · <Link href="/entrar">Entrar</Link>
      </footer>
    </div>
  );
}
