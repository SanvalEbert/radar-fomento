import { describe, expect, it } from "vitest";
import { extrairProdutos } from "@/lib/editais/produtos";

describe("produtos da pesquisa", () => {
  it("pede ao modelo as áreas da taxonomia e valida os produtos", async () => {
    let instrucao = "";
    const r = await extrairProdutos([{ tipo: "texto", texto: "edital", titulo: "EDITAL" }], ["Ciência de Dados", "Educação / EdTech"], async (p) => {
      instrucao = p.instrucao;
      return { modelo: "m", dados: { produtos: [{ produto: "Painel de indicadores", tipo: "software_plataforma", exigencia: "possivel", descricao: "Painel público.", base_no_edital: "", competencias: ["visualização de dados"], areas: ["Ciência de Dados"], publico: "gestores", parceiros: "" }], observacoes: [] } };
    });
    expect(instrucao).toContain("Ciência de Dados; Educação / EdTech");
    expect(r.produtos[0]!.tipo).toBe("software_plataforma");
  });

  it("recusa sem o arquivo do edital", async () => {
    await expect(extrairProdutos([], [], async () => ({ modelo: "m", dados: {} }))).rejects.toThrow("não está disponível");
  });
});
