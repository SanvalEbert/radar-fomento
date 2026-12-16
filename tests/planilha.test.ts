import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { lerPlanilhaPesquisadores } from "@/lib/planilha/ler";

async function planilha(extra?: (wb: ExcelJS.Workbook) => void) {
  const wb = new ExcelJS.Workbook();
  const perfis = wb.addWorksheet("Perfis");
  perfis.addRow(["ID", "Nome", "Instituição / vínculo público", "Contato institucional", "Potencial de liderança", "Confiança do perfil", "ORCID", "Lattes", "Fontes adicionais"]);
  perfis.addRow([1, "Ana Souza", "Universidade SENAI CIMATEC", "Ana@Exemplo.br", "Alto", "Alta", "https://orcid.org/0000-0001-0000-0001", "http://lattes.cnpq.br/1111111111111111", "https://a.br ; https://b.br"]);
  perfis.addRow([2, "Bruno Lima", "IFBA", "bruno@exemplo.br", "Altíssimo", "media", null, "https://lattes.cnpq.br/2222222222222222", null]);
  perfis.addRow([null, null, null]);
  const matriz = wb.addWorksheet("Matriz Competências");
  matriz.addRow(["ID", "Pesquisador", "Ambientes Imersivos / XR", "Cibersegurança", "Confiança do perfil", null, "Escala"]);
  matriz.addRow([1, "Ana Souza", 3, 0, "Alta", null, 0]);
  matriz.addRow([2, "Bruno Lima", 7, 1, "Média", null, 1]);
  const tax = wb.addWorksheet("Taxonomia");
  tax.addRow(["Competência", "Escopo", "Termos", "Observação"]);
  tax.addRow(["Ambientes Imersivos / XR", "VR e AR", "virtual reality; XR", "central"]);
  extra?.(wb);
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

describe("leitura da planilha de pesquisadores", () => {
  it("lê perfis pelos nomes das colunas e normaliza campos", async () => {
    const r = await lerPlanilhaPesquisadores(await planilha());
    expect(r.perfis).toHaveLength(2);
    expect(r.perfis[0]).toMatchObject({
      codigo: 1, nome: "Ana Souza", email: "ana@exemplo.br", potencial_lideranca: "Alto", confianca_perfil: "Alta",
      lattes_id: "1111111111111111", orcid: "https://orcid.org/0000-0001-0000-0001", fontes_adicionais: ["https://a.br", "https://b.br"],
    });
  });

  it("corrige grafia de categorias e avisa o que ficou fora da lista", async () => {
    const r = await lerPlanilhaPesquisadores(await planilha());
    expect(r.perfis[1]).toMatchObject({ confianca_perfil: "Média", potencial_lideranca: null });
    expect(r.avisos.some((a) => a.includes("Altíssimo"))).toBe(true);
  });

  it("lê a matriz 0 a 3, ignora colunas de legenda e notas fora da escala", async () => {
    const r = await lerPlanilhaPesquisadores(await planilha());
    expect(r.notas).toEqual([
      { codigo: 1, nome: "Ana Souza", area: "Ambientes Imersivos / XR", score: 3 },
      { codigo: 1, nome: "Ana Souza", area: "Cibersegurança", score: 0 },
      { codigo: 2, nome: "Bruno Lima", area: "Cibersegurança", score: 1 },
    ]);
    expect(r.avisos.some((a) => a.includes('"7"'))).toBe(true);
  });

  it("lê a taxonomia com termos de busca", async () => {
    const r = await lerPlanilhaPesquisadores(await planilha());
    expect(r.areas).toEqual([{ nome: "Ambientes Imersivos / XR", escopo: "VR e AR", termos_busca: ["virtual reality", "XR"], observacao_matching: "central", ordem: 1 }]);
  });

  it("exige a aba Perfis", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Outra").addRow(["x"]);
    await expect(lerPlanilhaPesquisadores((await wb.xlsx.writeBuffer()) as ArrayBuffer)).rejects.toThrow(/Perfis/);
  });
});
