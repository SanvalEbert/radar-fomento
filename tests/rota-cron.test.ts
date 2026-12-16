import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/servico", () => ({ supabaseServico: () => { throw new Error("não deveria chegar ao banco"); } }));
const { GET } = await import("@/app/api/cron/radar/route");

afterEach(() => { delete process.env.CRON_SECRET; });

describe("rota agendada /api/cron/radar", () => {
  it("recusa chamada sem o segredo, com segredo errado ou sem segredo configurado", async () => {
    expect((await GET(new NextRequest("https://r/api/cron/radar"))).status).toBe(401);
    process.env.CRON_SECRET = "certo";
    expect((await GET(new NextRequest("https://r/api/cron/radar", { headers: { authorization: "Bearer errado" } }))).status).toBe(401);
    expect((await GET(new NextRequest("https://r/api/cron/radar"))).status).toBe(401);
  });

  it("com o segredo certo, informa o erro de configuração em vez de quebrar", async () => {
    process.env.CRON_SECRET = "certo";
    const r = await GET(new NextRequest("https://r/api/cron/radar", { headers: { authorization: "Bearer certo" } }));
    expect(r.status).toBe(500);
    expect((await r.json()).erro).toContain("não deveria chegar");
  });
});
