import { describe, expect, it } from "vitest";
import { conferirLimites, gerarMinuta, instrucaoMinuta, type EditalParaMinuta, type Minuta } from "@/lib/minuta/gerar";
import type { ChamarModelo } from "@/lib/ia/modelo";

const edital: EditalParaMinuta = {
  titulo: "Chamada Exemplo", objetivo: "Apoiar pesquisa aplicada", linhas_tematicas: ["XR na educação"], criterios_avaliacao: [],
  secoes_formulario: [{ nome: "Objetivos e metas", limite_caracteres: 50, orientacao: "objetivos mensuráveis" }],
  documentos_exigidos: ["Anuência"], elegibilidade: [], valores: [], vigencia_meses: 24,
};
const minuta: Minuta = {
  titulo_projeto: "Projeto de teste",
  secoes: [
    { secao: "Objetivos e metas", o_que_o_edital_pede: "Objetivos mensuráveis", o_que_o_projeto_tem: "6 objetivos", ajuste_sugerido: "Reduzir para 4", texto_proposto: "x".repeat(80), situacao: "pronta", limite_caracteres: 50 },
    { secao: "Resumo", o_que_o_edital_pede: "Resumo", o_que_o_projeto_tem: "Resumo", ajuste_sugerido: "", texto_proposto: "curto", situacao: "pronta", limite_caracteres: 50 },
  ],
  alertas: [],
};

describe("minuta de submissão", () => {
  it("monta a instrução com as seções e limites do edital", () => {
    const t = instrucaoMinuta(edital);
    expect(t).toContain("- Objetivos e metas (até 50 caracteres): objetivos mensuráveis");
    expect(t).toContain("Vigência: 24 meses");
  });

  it("avisa quando o edital não lista as seções", () => {
    expect(instrucaoMinuta({ ...edital, secoes_formulario: [] })).toMatch(/não lista as seções/);
  });

  it("marca para ajuste o texto acima do limite de caracteres", () => {
    const r = conferirLimites(minuta);
    expect(r.secoes[0]).toMatchObject({ situacao: "ajustar" });
    expect(r.secoes[0]!.ajuste_sugerido).toMatch(/80 caracteres, acima do limite de 50/);
    expect(r.secoes[1]!.situacao).toBe("pronta");
  });

  it("valida a resposta do modelo e aplica a conferência de limites", async () => {
    const falso: ChamarModelo = async () => ({ dados: minuta, modelo: "m" });
    const r = await gerarMinuta(edital, { tipo: "texto", texto: "projeto", titulo: "projeto.txt" }, falso);
    expect(r.modelo).toBe("m");
    expect(r.secoes[0]!.situacao).toBe("ajustar");
    await expect(gerarMinuta(edital, { tipo: "texto", texto: "p", titulo: "p" }, async () => ({ dados: { secoes: [] }, modelo: "m" }))).rejects.toThrow();
  });
});
