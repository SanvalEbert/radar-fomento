import { describe, expect, it } from "vitest";
import { mensagemAmigavel } from "@/lib/mensagens";

describe("mensagens de erro na interface", () => {
  it("resume o erro de schema observado no radar", () => {
    const erro = 'Não foi possível ler: [{"expected":"array","code":"invalid_type","path":["linhas_tematicas"]}]';
    expect(mensagemAmigavel(erro)).toMatch(/formato incompatível/);
    expect(mensagemAmigavel(erro)).not.toContain("invalid_type");
  });
  it("preserva erros curtos úteis, mas não detalhes extensos", () => {
    expect(mensagemAmigavel("O portal respondeu 403.")).toBe("O portal respondeu 403.");
    expect(mensagemAmigavel("x".repeat(600)).length).toBeLessThan(240);
  });
});
