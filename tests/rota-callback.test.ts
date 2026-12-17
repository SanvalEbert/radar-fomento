import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

let primeiroAcessoConcluido = true;
vi.mock("@/lib/supabase/servidor", () => ({
  supabaseServidor: async () => ({
    auth: { exchangeCodeForSession: async (code: string) => (code === "bom" ? { data: { user: { id: "u1" } }, error: null } : { data: {}, error: { message: "inválido" } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { primeiro_acesso_concluido: primeiroAcessoConcluido } }) }) }) }),
  }),
}));
const { GET } = await import("@/app/auth/callback/route");
const destino = async (url: string) => new URL((await GET(new NextRequest(url))).headers.get("location")!).pathname + new URL((await GET(new NextRequest(url))).headers.get("location")!).search;

describe("retorno do login (/auth/callback)", () => {
  it("leva ao radar, ou ao perfil no primeiro acesso", async () => {
    primeiroAcessoConcluido = true;
    expect(await destino("https://r/auth/callback?code=bom")).toBe("/radar");
    primeiroAcessoConcluido = false;
    expect(await destino("https://r/auth/callback?code=bom")).toBe("/perfil?bem-vindo=1");
  });

  it("respeita destino interno e recusa endereço externo", async () => {
    primeiroAcessoConcluido = true;
    expect(await destino("https://r/auth/callback?code=bom&proximo=/nova-senha")).toBe("/nova-senha");
    for (const externo of ["//golpe.com", "https://golpe.com", "/\\\\golpe.com", "javascript:alert(1)"]) {
      const loc = (await GET(new NextRequest(`https://r/auth/callback?code=bom&proximo=${encodeURIComponent(externo)}`))).headers.get("location")!;
      expect(new URL(loc).host).toBe("r");
      expect(new URL(loc).pathname).toBe("/radar");
    }
  });

  it("código inválido volta à entrada com erro fixo", async () => {
    expect(await destino("https://r/auth/callback?code=ruim")).toBe("/entrar?erro=link");
  });
});
