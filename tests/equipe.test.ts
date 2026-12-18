import { describe, expect, it } from "vitest";
import { classificarTitulacao, montarTime, type CandidatoTime } from "@/lib/equipe/time";
import { extrairRegrasEquipe, type RegrasEquipe } from "@/lib/equipe/regras";

const area = (area_id: number, nome: string, nota: number, peso = 3) => ({ area_id, nome, peso, nota });
const c = (id: string, formacao: string, aderencia: number, areas: CandidatoTime["areas"], avaliacao_humana: string | null = null): CandidatoTime =>
  ({ pesquisador_id: id, nome: id, formacao, aderencia, avaliacao_humana, areas });

const BASE = [
  c("ana", "Doutorado em Hidrologia", 0.8, [area(1, "Recursos hídricos", 3), area(2, "Ciência de dados", 1)]),
  c("bruno", "Mestrado em Computação", 0.75, [area(1, "Recursos hídricos", 3), area(2, "Ciência de dados", 1)]),
  c("caio", "Doutorado em Estatística", 0.5, [area(1, "Recursos hídricos", 0), area(2, "Ciência de dados", 3)]),
  c("dani", "Engenharia da Computação em andamento", 0.35, [area(2, "Ciência de dados", 2)]),
  c("edu", "Doutorado em Física", 0.9, [area(1, "Recursos hídricos", 3)], "incorreta"),
];

const regras = (o: Partial<RegrasEquipe> = {}): RegrasEquipe => ({
  tamanho_minimo: null, tamanho_maximo: null, coordenacao: "Doutor com vínculo", parcerias: [], bolsas: [], observacoes: [],
  categorias: [{ categoria: "estudantes_graduacao", situacao: "permitido", detalhe: "IC" }], ...o,
});

describe("titulação lida da formação", () => {
  it("separa doutorado, mestrado, graduação e estudante", () => {
    expect(classificarTitulacao("Doutorado em Modelagem; mestrado em X")).toBe("doutorado");
    expect(classificarTitulacao("Psicologia; mestrado em Administração")).toBe("mestrado");
    expect(classificarTitulacao("Engenharia da Computação em andamento")).toBe("estudante");
    expect(classificarTitulacao("Perfil discente; bolsista de Iniciação Científica")).toBe("estudante");
    expect(classificarTitulacao("Engenharia de Computação; experiência em dados")).toBe("graduacao");
    expect(classificarTitulacao(null)).toBe("indefinida");
  });
});

describe("time sugerido", () => {
  it("coordenação por doutorado de maior aderência, cobertura de áreas, estudante quando permitido, sem os marcados ✗", () => {
    const t = montarTime(BASE, regras());
    expect(t.membros.map((m) => [m.nome, m.papel])).toEqual([
      ["ana", "Coordenação"], ["caio", "Pesquisador(a)"], ["bruno", "Pesquisador(a)"], ["dani", "Estudante"],
    ]);
    expect(t.membros[1]!.motivo).toBe("Cobre Ciência de dados");
    expect(t.membros.some((m) => m.nome === "edu")).toBe(false);
    expect(t.areasDescobertas).toEqual([]);
  });

  it("respeita o máximo do edital e não inclui estudante quando o edital veda", () => {
    const t = montarTime(BASE, regras({ tamanho_maximo: 2, categorias: (["estudantes_graduacao", "estudantes_mestrado", "estudantes_doutorado"] as const).map((k) => ({ categoria: k, situacao: "vedado", detalhe: "" })) }));
    expect(t.membros.map((m) => m.nome)).toEqual(["ana", "caio"]);
    expect(t.alertas).toContain("O edital não admite estudantes na equipe.");
  });

  it("avisa quando falta coordenador doutor e quando o edital pede mais membros que a base oferece", () => {
    const t = montarTime([c("bia", "Mestrado em Redes", 0.7, [area(1, "Redes", 3)])], regras({ tamanho_minimo: 4 }));
    expect(t.alertas.join(" ")).toContain("Nenhum candidato com doutorado");
    expect(t.alertas.join(" ")).toContain("ao menos 4 membros");
  });
});

describe("regras de equipe do edital", () => {
  it("pede ao modelo todas as categorias e valida a resposta", async () => {
    let instrucao = "";
    const r = await extrairRegrasEquipe([{ tipo: "texto", texto: "edital", titulo: "EDITAL" }], async (p) => {
      instrucao = p.instrucao;
      return { modelo: "m", dados: regras({ tamanho_maximo: 10 }) };
    });
    expect(instrucao).toContain("empresas (Empresas)");
    expect(r.tamanho_maximo).toBe(10);
  });
});
