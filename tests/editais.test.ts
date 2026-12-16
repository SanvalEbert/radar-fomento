import { describe, expect, it } from "vitest";
import { EsquemaEdital, esquemaJson } from "@/lib/editais/esquema";
import { instrucaoLeitor, lerEdital, posProcessar } from "@/lib/editais/ler";
import { datasDeAviso, proximosAlertas } from "@/lib/editais/alertas";
import type { ChamarModelo, PedidoEstruturado } from "@/lib/ia/modelo";
import { respostaModelo } from "./fixtures/edital-modelo";



const areas = [{ id: 1, nome: "Ambientes Imersivos / XR", escopo: "VR e AR" }, { id: 2, nome: "Inteligência Artificial / ML", escopo: null }];

describe("leitor de editais", () => {
  it("gera um JSON Schema de objeto para a ferramenta do modelo", () => {
    const s = esquemaJson(EsquemaEdital);
    expect(s.type).toBe("object");
    expect((s.required as string[])).toEqual(expect.arrayContaining(["titulo", "cronograma", "areas_relacionadas"]));
    expect(s.$schema).toBeUndefined();
  });

  it("inclui a taxonomia com ids na instrução", () => {
    expect(instrucaoLeitor(areas)).toContain("1 · Ambientes Imersivos / XR (VR e AR)");
  });

  it("descarta áreas fora da taxonomia, remove duplicadas e ordena por peso", () => {
    const r = posProcessar(respostaModelo, new Set([1, 2]));
    expect(r.areas_relacionadas.map((a) => [a.area_id, a.peso])).toEqual([[1, 3], [2, 2]]);
  });

  it("ordena o cronograma e usa o fim da janela de submissão como prazo", () => {
    const r = posProcessar(respostaModelo, new Set([1, 2]));
    expect(r.cronograma.map((m) => m.tipo)).toEqual(["publicacao", "submissao", "resultado_preliminar"]);
    expect(r.prazo_submissao).toBe("2027-03-15");
  });

  it("recusa resposta fora do formato", () => {
    expect(() => posProcessar({ titulo: "" }, new Set([1]))).toThrow();
    expect(() => posProcessar({ ...respostaModelo, cronograma: [{ nome: "x", data: "15/03/2027", data_fim: null, tipo: "submissao" }] }, new Set([1]))).toThrow();
  });

  it("envia o PDF e a ferramenta ao modelo e devolve o edital validado", async () => {
    let pedido: PedidoEstruturado | undefined;
    const falso: ChamarModelo = async (p) => { pedido = p; return { dados: respostaModelo, modelo: "modelo-teste" }; };
    const r = await lerEdital({ tipo: "pdf", base64: "JVBERi0=", titulo: "edital.pdf" }, areas, falso);
    expect(pedido!.ferramenta.nome).toBe("registrar_edital");
    expect(pedido!.anexos[0]).toMatchObject({ tipo: "pdf", titulo: "edital.pdf" });
    expect(pedido!.sistema).toMatch(/Nunca invente/);
    expect(r).toMatchObject({ agencia: "CNPq", modelo: "modelo-teste", prazo_submissao: "2027-03-15" });
  });
});

describe("alertas do cronograma", () => {
  const cronograma = posProcessar(respostaModelo, new Set([1, 2])).cronograma;

  it("lista os próximos marcos com dias restantes e marca a submissão urgente a 7 dias", () => {
    const a = proximosAlertas(cronograma, new Date(2027, 2, 10));
    expect(a.map((x) => [x.tipo, x.diasRestantes, x.urgente])).toEqual([["submissao", 5, true], ["resultado_preliminar", 31, false]]);
  });

  it("calcula os avisos de 7, 3 e 1 dia antes do prazo", () => {
    expect(datasDeAviso("2027-03-15")).toEqual(["2027-03-08", "2027-03-12", "2027-03-14"]);
    expect(datasDeAviso("2027-03-02")).toEqual(["2027-02-23", "2027-02-27", "2027-03-01"]);
  });
});
