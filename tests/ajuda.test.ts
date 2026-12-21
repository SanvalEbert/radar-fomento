import { describe, expect, it } from "vitest";
import { secoesDoManual } from "@/lib/ajuda";

describe("manual do usuário", () => {
  it("divide o manual em 10 seções com figuras e diagramas", () => {
    const { titulo, secoes } = secoesDoManual();
    expect(titulo).toMatch(/manual do usuário/i);
    expect(secoes.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `secao-${i + 1}`));
    const html = secoes.map((s) => s.html).join("");
    expect(html.match(/<figure>/g)?.length).toBe(11);
    expect(html).toContain("ajuda-jornada");
    expect(html).toContain("ajuda-plano");
    expect(html).not.toMatch(/&#91;image|\*Diagram|\*Chart/);
  });

  it("busca sem acento", () => {
    const { secoes } = secoesDoManual("# T\n\n## 1. Aderência\n\nTexto com prazo.\n");
    expect(secoes[0]?.texto).toContain("aderencia");
  });
});
