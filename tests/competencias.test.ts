import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { escalaPorEvidencias, sugerirCompetencias, type Area } from "@/lib/competencias/sugerir";
import { lerXmlLattes } from "@/lib/lattes/arquivo";
import { parseLattesXml } from "@/lib/lattes/parser";

const areas: Area[] = [
  { id: 1, nome: "Ambientes Imersivos / XR", termos_busca: ["virtual reality", "XR"] },
  { id: 2, nome: "Inteligência Artificial / ML", termos_busca: ["machine learning"] },
  { id: 4, nome: "Cibersegurança", termos_busca: ["cybersecurity"] },
  { id: 5, nome: "Computação de Alto Desempenho", termos_busca: ["GPU computing"] },
  { id: 10, nome: "Indústria 4.0 / Smart Cities / IoT", termos_busca: ["IoT"] },
];
const cv = parseLattesXml(lerXmlLattes(new Uint8Array(readFileSync(new URL("./fixtures/curriculo-ficticio.xml", import.meta.url)))));
const sug = (id: number) => sugerirCompetencias(cv, areas, 2026).find((s) => s.areaId === id)!;

describe("sugestão de notas a partir do Lattes", () => {
  it("segue a escala 0 a 3 da matriz", () => {
    expect([0, 1, 2, 3, 5, 6, 20].map(escalaPorEvidencias)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });

  it("conta produções recentes e o resumo, com os títulos como evidência", () => {
    const xr = sug(1);
    expect(xr.evidencias).toEqual(expect.arrayContaining(["Avaliação de usabilidade em realidade virtual", "Realidade aumentada na formação profissional"]));
    expect(xr.evidencias).not.toContain("Metaverso e ensino técnico");
    expect(xr.scoreSugerido).toBe(2);
  });

  it("casa termos em português com acento e palavras-chave", () => {
    expect(sug(2).evidencias).toContain("Aprendizado de máquina para manutenção preditiva");
    expect(sug(10).evidencias).toEqual(expect.arrayContaining(["Gêmeos digitais para manufatura"]));
  });

  it("não cria evidência onde não há", () => {
    expect(sug(4)).toMatchObject({ scoreSugerido: 0, evidencias: [] });
  });

  it("não confunde sigla curta com pedaço de palavra", () => {
    const so = sugerirCompetencias({ resumo: null, areasAtuacao: [], producoes: [{ tipo: "artigo", titulo: "Estudo sobre gpus e drogpu", ano: 2025, veiculo: null, doi: null, palavrasChave: [], papel: null }] }, areas, 2026);
    expect(so.find((s) => s.areaId === 5)!.scoreSugerido).toBe(0);
  });
});
