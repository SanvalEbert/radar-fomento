import { describe, expect, it } from "vitest";
import { interpretarFinep, buscarFinep } from "@/lib/radar/finep";
import { entradasRecentes, montarListagem } from "@/lib/radar/sitemap";
import { baixar } from "@/lib/radar/pagina";

describe("FINEP (API pública de chamadas)", () => {
  const itens = [
    { id: 1171625, titulo: "Pesquisa Não Clínica e Clínica Estratégica para o SUS", prazoProposto: "2027-03-04T18:00:00.000Z", dataDePublicacao: "2026-11-25T00:00:00.000Z", descricaoRawText: "SELEÇÃO PÚBLICA MCTI/FINEP/FNDCT – apoio a ICTs", publicoAlvo: [{ key: "ict", name: "ICT" }] },
    { id: 958302, titulo: "TECNOVA 2026/2027", prazoProposto: "2026-08-03T00:00:00.000Z", publicoAlvo: [] },
    { id: 1060720, titulo: "COOPERAMAIS – Empresas", prazoProposto: "2027-04-30T00:00:00.000Z", publicoAlvo: [{ key: "empresa1", name: "Empresa" }, { key: "empresa2", name: "Empresa" }] },
    { id: 1, titulo: "Fluxo contínuo", prazoProposto: null, publicoAlvo: [{ key: "ict", name: "ICT" }] },
  ];

  it("descarta prazo vencido, monta o link da chamada e indica o público", () => {
    const r = interpretarFinep(itens, "2026-12-16");
    expect(r.map((c) => c.url)).toEqual([
      "https://www.finep.gov.br/e/chamada-publica/222684/1171625",
      "https://www.finep.gov.br/e/chamada-publica/222684/1060720",
      "https://www.finep.gov.br/e/chamada-publica/222684/1",
    ]);
    expect(r[0]).toMatchObject({ prazo: "2027-03-04", publicado_em: "2026-11-25" });
    expect(r[0]!.resumo).toContain("Público: ICT.");
    expect(r[1]!.resumo).toContain("Público: empresas (ICT só como parceira)");
    expect(r[2]!.resumo).toContain("fluxo contínuo");
  });

  it("consulta só as chamadas com situação aberta", async () => {
    let pedido = "";
    await buscarFinep("2026-12-16", async (url) => { pedido = url; return new Response(JSON.stringify({ items: [] })); });
    expect(decodeURIComponent(pedido)).toContain("filter=situacao eq 'aberta'");
  });
});

describe("fontes por sitemap (EMBRAPII)", () => {
  const xml = `<urlset>
<url><loc>https://embrapii.org.br/chamadas-publicas/</loc><lastmod>2026-12-16T10:00:00+00:00</lastmod></url>
<url><loc>https://embrapii.org.br/chamadas-publicas/chamada-interna-no-03-aco-e-cimento-giz/</loc><lastmod>2026-12-16T10:00:00+00:00</lastmod></url>
<url><loc>https://embrapii.org.br/chamadas-publicas/chamada-publica-centro-de-competencia-embrapii-no-02-2026/</loc><lastmod>2026-12-11T10:00:00+00:00</lastmod></url>
<url><loc>https://embrapii.org.br/chamadas-publicas/chamada-publica-unidades-embrapii-no-03-2025/</loc><lastmod>2026-12-11T10:00:00+00:00</lastmod></url>
<url><loc>https://embrapii.org.br/chamadas-publicas/chamada-antiga-2026/</loc><lastmod>2025-01-10T10:00:00+00:00</lastmod></url>
</urlset>`;
  const p = { sitemap: "https://embrapii.org.br/chamadas_publicas-sitemap.xml", prefixo: "https://embrapii.org.br/chamadas-publicas/" };

  it("fica com as chamadas recentes do ano corrente, sem a página índice", () => {
    expect(entradasRecentes(xml, p, "2026-12-16").map((e) => e.url.split("/").at(-2))).toEqual([
      "chamada-interna-no-03-aco-e-cimento-giz",
      "chamada-publica-centro-de-competencia-embrapii-no-02-2026",
    ]);
  });

  it("monta a listagem com título, link e PDFs de cada página", async () => {
    const buscar = async (url: string) => url.endsWith(".xml")
      ? new Response(xml, { headers: { "content-type": "application/xml" } })
      : new Response(`<html><h1>Chamada Pública &#8211; IA</h1><p>Inscrições até 30/01/2027.</p><a href="https://storage.googleapis.com/x/edital.pdf">Download</a></html>`, { headers: { "content-type": "text/html" } });
    const l = await montarListagem(p, "2026-12-16", buscar);
    expect(l.links.size).toBe(2);
    expect(l.texto).toContain("## Chamada Pública – IA [link: https://embrapii.org.br/chamadas-publicas/chamada-interna-no-03-aco-e-cimento-giz/]");
    expect(l.texto).toContain("PDF: Download [link: https://storage.googleapis.com/x/edital.pdf]");
  });
});

describe("download das páginas", () => {
  it("tenta de novo após falha de rede e informa a causa se persistir", async () => {
    let n = 0;
    const falha = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } });
    const r = await baixar("https://x.br", async () => { n++; if (n === 1) throw falha; return new Response("ok", { headers: { "content-type": "text/html" } }); });
    expect(n).toBe(2);
    expect(new TextDecoder().decode(r.bytes)).toBe("ok");
    await expect(baixar("https://x.br", async () => { throw falha; })).rejects.toThrow("Falha de rede ao abrir o portal (ECONNRESET).");
  });

  it("não insiste em erro 4xx e insiste em 5xx", async () => {
    let n = 0;
    await expect(baixar("https://x.br", async () => { n++; return new Response("", { status: 404 }); })).rejects.toThrow("respondeu 404");
    expect(n).toBe(1);
    n = 0;
    await expect(baixar("https://x.br", async () => { n++; return new Response("", { status: 503 }); })).rejects.toThrow("respondeu 503");
    expect(n).toBe(2);
  });
});
