import { describe, expect, it } from "vitest";
import { areaRadar, filtroAreaRadar, linkRadar } from "@/lib/radar/visualizacao";
import { createClient } from "@supabase/supabase-js";

describe("busca de oportunidades por área de competência", () => {
  it("aceita IDs válidos e rejeita parâmetros inválidos", () => {
    expect(areaRadar("3")).toBe(3);
    for (const invalido of ["", "0", "-2", "1.1", "1,2", ["1", "2"], undefined, "9007199254740993"]) {
      expect(areaRadar(invalido)).toBeNull();
    }
  });

  it("combina a área com agência, situação e modo e permite limpar apenas a área", () => {
    const u = new URL(linkRadar("historico", "abertas", "CNPq & CAPES", 3), "https://radar.test");
    expect(u.searchParams.get("consulta")).toBe("historico");
    expect(u.searchParams.get("mostrar")).toBe("abertas");
    expect(u.searchParams.get("agencia")).toBe("CNPq & CAPES");
    expect(u.searchParams.get("area")).toBe("3");
    expect(linkRadar("historico", "abertas", "CNPq", null)).not.toContain("area=");
  });

  it("gera filtro de contenção JSONB correto no SDK Supabase", async () => {
    let url = "";
    const db = createClient("https://exemplo.supabase.co", "chave-de-teste", {
      global: { fetch: async (input) => { url = String(input); return new Response("[]", { headers: { "content-type": "application/json" } }); } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await db.from("oportunidades").select("id").contains("areas_triagem", filtroAreaRadar(3)).eq("agencia", "CNPq");
    const params = new URL(url).searchParams;
    expect(params.get("areas_triagem")).toBe('cs.[{"area_id":3}]');
    expect(params.get("agencia")).toBe("eq.CNPq");
  });
});
