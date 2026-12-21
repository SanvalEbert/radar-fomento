import { readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";

export interface SecaoAjuda { id: string; numero: string; titulo: string; html: string; texto: string; subtitulos: string[] }

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Divide o manual (src/conteudo/manual.md) em seções de nível 2 já convertidas em HTML. */
export function secoesDoManual(markdown?: string): { titulo: string; secoes: SecaoAjuda[] } {
  const texto = markdown ?? readFileSync(path.join(process.cwd(), "src/conteudo/manual.md"), "utf8");
  const [cabeca, ...partes] = texto.split(/^## /m);
  const titulo = ((cabeca ?? "").match(/^# (.+)$/m)?.[1] ?? "Manual do usuário").trim();
  const secoes = partes.map((parte, i) => {
    const quebra = parte.indexOf("\n");
    const linhaTitulo = parte.slice(0, quebra).trim();
    const corpo = parte.slice(quebra + 1);
    const numero = linhaTitulo.match(/^(\d+)\./)?.[1] ?? String(i + 1);
    const html = marked.parse(corpo, { async: false }) as string;
    const subtitulos = [...corpo.matchAll(/^### (.+)$/gm)].map((m) => (m[1] ?? "").trim());
    return {
      id: `secao-${numero}`,
      numero,
      titulo: linhaTitulo.replace(/^\d+\.\s*/, ""),
      html: html.replace(/<a href="http/g, '<a target="_blank" rel="noreferrer" href="http'),
      texto: semAcento(`${linhaTitulo} ${corpo.replace(/<[^>]+>/g, " ")}`),
      subtitulos,
    };
  });
  return { titulo, secoes };
}

export { semAcento };
