import { describe, expect, it } from "vitest";
import { htmlParaTexto, ehPdf, decodificarHtml } from "@/lib/radar/pagina";
import { extrairChamadas } from "@/lib/radar/extrair";
import { triar, type AreaComCobertura } from "@/lib/radar/triagem";
import { escolherPdf } from "@/lib/radar/selecionar";
import { compor } from "@/lib/radar/avisos";
import { hojeBahia } from "@/lib/radar/coletar";
import type { ChamarModelo, PedidoEstruturado } from "@/lib/ia/modelo";

const HTML = `<html><head><title>x</title><script>var a = "<a href='/falso'>falso</a>";</script></head><body>
<nav><a href="/menu">Menu</a></nav>
<h2>Chamadas abertas</h2>
<div><a href="/cnpq/chamada-30-2026">Chamada Pública CNPq Nº 30/2026 &ndash; Inteligência Artificial</a><p>Inscrições: 19/08/2026</p></div>
<div><a href="https://www.gov.br/cnpq/chamada-21.pdf">Edital da Chamada 21/2026</a> <a href="/anexo-1.pdf">Anexo I</a> (prazo encerrado em 10/01/2026)</div>
<p>Submissão até 30/12/2026.</p>
<a href="mailto:x@y.br">contato</a>
</body></html>`;

describe("leitura da página de listagem", () => {
  const p = htmlParaTexto(HTML, "https://www.gov.br/cnpq/pt-br/chamadas/abertas");

  it("mantém os links absolutos junto do texto e decodifica entidades", () => {
    expect(p.texto).toContain("Chamada Pública CNPq Nº 30/2026 – Inteligência Artificial [link: https://www.gov.br/cnpq/chamada-30-2026]");
    expect(p.texto).toContain("Inscrições: 19/08/2026");
  });

  it("ignora scripts, menus e links que não são web", () => {
    expect(p.texto).not.toContain("falso");
    expect(p.links.has("https://www.gov.br/menu")).toBe(false);
    expect([...p.links.keys()].some((u) => u.startsWith("mailto"))).toBe(false);
  });

  it("separa os PDFs da página", () => {
    expect(p.pdfs.map((x) => x.url)).toEqual(["https://www.gov.br/cnpq/chamada-21.pdf", "https://www.gov.br/anexo-1.pdf"]);
  });

  it("detecta PDF pelo cabeçalho e decodifica páginas em ISO-8859-1", () => {
    expect(ehPdf("application/octet-stream", new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(ehPdf("text/html", new TextEncoder().encode("<html>"))).toBe(false);
    expect(decodificarHtml(new Uint8Array([0x43, 0xe9]), "text/html; charset=ISO-8859-1")).toBe("Cé");
  });
});

describe("extração das chamadas", () => {
  const pagina = htmlParaTexto(HTML, "https://www.gov.br/cnpq/pt-br/chamadas/abertas");
  const resposta = {
    chamadas: [
      { titulo: "Chamada CNPq 30/2026 – IA", url: "https://www.gov.br/cnpq/chamada-30-2026", situacao: "aberta", prazo: "2026-12-30", publicado_em: null, resumo: "Apoio a projetos de inteligência artificial" },
      { titulo: "Chamada CNPq 30/2026 – IA (repetida)", url: "https://www.gov.br/cnpq/chamada-30-2026", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
      { titulo: "Chamada inventada pelo modelo", url: "https://www.gov.br/cnpq/nao-existe", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
      { titulo: "Chamada 21/2026 encerrada", url: "https://www.gov.br/cnpq/chamada-21.pdf", situacao: "encerrada", prazo: null, publicado_em: null, resumo: null },
      { titulo: "Chamada com prazo vencido", url: "https://www.gov.br/anexo-1.pdf", situacao: "aberta", prazo: "2026-01-10", publicado_em: null, resumo: null },
    ],
  };

  it("aceita só links que existem na página, abertas e no prazo, sem repetir", async () => {
    let pedido: PedidoEstruturado | undefined;
    const falso: ChamarModelo = async (p) => { pedido = p; return { dados: resposta, modelo: "rapido" }; };
    const r = await extrairChamadas(pagina, { nome: "CNPq", agencia: "CNPq" }, "2026-12-16", falso);
    expect(r.chamadas.map((c) => c.url)).toEqual(["https://www.gov.br/cnpq/chamada-30-2026"]);
    expect(r.descartadas).toBe(4);
    expect(pedido!.modelo).toBe("claude-haiku-5-5");
    expect(pedido!.instrucao).toContain("2026-12-16");
  });

  it("não chama o modelo para página vazia", async () => {
    const r = await extrairChamadas({ texto: " ", links: new Map(), pdfs: [] }, { nome: "x", agencia: "x" }, "2026-12-16", async () => { throw new Error("não deveria chamar"); });
    expect(r.chamadas).toEqual([]);
  });
});

describe("triagem", () => {
  const areas: AreaComCobertura[] = [
    { id: 1, nome: "Ambientes Imersivos / XR", termos_busca: ["virtual reality"], cobertura: 13 },
    { id: 2, nome: "Inteligência Artificial / ML", termos_busca: ["machine learning"], cobertura: 6 },
    { id: 5, nome: "Computação de Alto Desempenho", termos_busca: ["HPC"], cobertura: 1 },
  ];

  it("dá nota maior quando a área tem mais cobertura na base e soma áreas encontradas", () => {
    const xr = triar("Chamada para realidade virtual na educação", areas);
    const hpc = triar("Infraestrutura de HPC para pesquisa", areas);
    const ambas = triar("Realidade virtual e inteligência artificial na indústria", areas);
    expect(xr).toEqual({ triagem: 1, areas: [{ area_id: 1, termos: ["realidade virtual"] }] });
    expect(hpc.triagem).toBeCloseTo(0.242, 3);
    expect(ambas.areas.map((a) => a.area_id)).toEqual([1, 2]);
  });

  it("uma palavra genérica isolada não dá nota alta; termo composto dá", () => {
    const edu: AreaComCobertura[] = [{ id: 11, nome: "Educação / EdTech", termos_busca: [], cobertura: 13 }];
    expect(triar("Pesquisas sobre desigualdades e suas implicações para a educação", edu).triagem).toBeLessThan(0.5);
    expect(triar("Tecnologia educacional e ensino a distância", edu).triagem).toBeGreaterThanOrEqual(0.5);
  });

  it("devolve zero quando nenhuma área aparece", () => {
    expect(triar("Programa de bolsas de iniciação científica júnior em pesca artesanal", areas)).toEqual({ triagem: 0, areas: [] });
  });
});

describe("escolha do PDF do edital", () => {
  it("prefere o edital aos anexos e resultados", () => {
    expect(escolherPdf([
      { url: "https://x.br/anexo-I-formulario.pdf", texto: "Anexo I" },
      { url: "https://x.br/resultado.pdf", texto: "Resultado preliminar" },
      { url: "https://x.br/doc-123.pdf", texto: "Chamada Pública 30/2026" },
    ])).toBe("https://x.br/doc-123.pdf");
    expect(escolherPdf([])).toBeNull();
  });
});

describe("avisos e datas", () => {
  it("compõe um e-mail único com todos os avisos", () => {
    const { assunto, texto } = compor([
      { chave: "a", titulo: "Faltam 3 dias para a submissão", linhas: ["Chamada X", "https://radar/editais/1"] },
      { chave: "b", titulo: "2 chamadas novas", linhas: ["CNPq · Y"] },
    ]);
    expect(assunto).toBe("Radar de Fomento · 2 avisos");
    expect(texto).toContain("FALTAM 3 DIAS PARA A SUBMISSÃO\n  Chamada X");
  });

  it("usa a data de Salvador para o dia da coleta", () => {
    expect(hojeBahia(new Date("2026-12-17T02:00:00Z"))).toBe("2026-12-16");
    expect(hojeBahia(new Date("2026-12-17T03:30:00Z"))).toBe("2026-12-17");
  });
});

import { interpretarResultados } from "@/lib/radar/funding-tenders";

describe("Funding & Tenders (ERC e Horizon Europe)", () => {
  const json = {
    totalResults: 4,
    results: [
      { metadata: { identifier: ["ERC-2027-STG"], title: ["ERC Starting Grant"], deadlineDate: ["2027-01-14T17:00:00.000+0100"], startDate: ["2026-07-10"], frameworkProgramme: ["43108390"] } },
      { metadata: { identifier: ["HORIZON-CL4-2027-DIGITAL-01-05"], title: ["AI for manufacturing"], deadlineDate: ["2026-09-01T17:00:00.000+0200", "2027-03-02T17:00:00.000+0100"], frameworkProgramme: ["43108390"] } },
      { metadata: { identifier: ["HORIZON-CL5-2026-01"], title: ["Encerrada"], deadlineDate: ["2026-04-01"], frameworkProgramme: ["43108390"] } },
      { metadata: { identifier: ["DIGITAL-2027-SKILLS"], title: ["Outro programa"], frameworkProgramme: ["43152860"] } },
      { metadata: { identifier: ["ERC-2027-POC"], title: ["Proof of Concept"], startDate: ["2027-01-20T00:00:00.000+0000"], deadlineDate: ["2027-03-10T00:00:00.000+0000"], frameworkProgramme: ["43108390"] } },
      { metadata: { identifier: ["HORIZON-X-SEM-PRAZO"], title: ["Sem prazo"], frameworkProgramme: ["43108390"] } },
    ],
  };

  it("separa ERC do restante do Horizon Europe e usa o próximo prazo ainda aberto", () => {
    const erc = interpretarResultados(json, { prefixo: "ERC-" }, "2026-12-16");
    const he = interpretarResultados(json, { excluir_prefixo: "ERC-" }, "2026-12-16");
    expect(erc.map((t) => t.prazo)).toEqual(["2027-01-14", "2027-03-10"]);
    expect(erc[1]!.resumo).toContain("Prevista: abre em 20/01/2027");
    expect(he).toHaveLength(1);
    expect(he[0]!.prazo).toBe("2027-03-02");
    expect(he[0]!.url).toContain("/topic-details/horizon-cl4-2027-digital-01-05");
  });
});

import { chaveDaApi, SemChaveDaApiError } from "@/lib/ia/modelo";

describe("chave da API", () => {
  it("remove quebra de linha, espaços e aspas coladas junto com a chave", () => {
    expect(chaveDaApi("sk-ant-abc123\n")).toBe("sk-ant-abc123");
    expect(chaveDaApi("  sk-ant-abc123\r\n ")).toBe("sk-ant-abc123");
    expect(chaveDaApi('"sk-ant-abc123"')).toBe("sk-ant-abc123");
    expect(chaveDaApi("ANTHROPIC_API_KEY=sk-ant-api03-Ab_c-9")).toBe("sk-ant-api03-Ab_c-9");
    expect(chaveDaApi("ANTHROPIC_API_KEY\nsk-ant-api03-xyz")).toBe("sk-ant-api03-xyz");
  });
  it("explica o problema quando a chave falta ou tem caractere inválido no meio", () => {
    expect(() => chaveDaApi(undefined)).toThrow(SemChaveDaApiError);
    expect(() => chaveDaApi("sk-ant abc")).toThrow("caractere inválido");
  });
});

describe("extração tolerante", () => {
  it("descarta só o item malformado e mantém os outros", async () => {
    const pagina = htmlParaTexto(`<a href="/a">Chamada A sobre IA</a><a href="/b">B</a>`, "https://ag.br/");
    const falso: ChamarModelo = async () => ({ modelo: "r", dados: { chamadas: [
      { titulo: "Chamada A sobre IA", url: "https://ag.br/a", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
      { titulo: "B", url: "https://ag.br/b", situacao: "aberta", prazo: null, publicado_em: null, resumo: null },
      { titulo: "Sem situação", url: "https://ag.br/a" },
    ] } });
    const r = await extrairChamadas(pagina, { nome: "x", agencia: "x" }, "2026-12-16", falso);
    expect(r.chamadas.map((c) => c.titulo)).toEqual(["Chamada A sobre IA"]);
    expect(r.descartadas).toBe(2);
  });
});

describe("páginas que listam só chamadas abertas", () => {
  const pagina = htmlParaTexto(`<a href="/c35">Chamada 35/2026 Desinformação</a><a href="/c20">Chamada 20/2026 antiga</a> inscrições até 30/11/2026`, "https://cnpq.br/");
  const falso: ChamarModelo = async () => ({ modelo: "r", dados: { chamadas: [
    { titulo: "Chamada 35/2026 Desinformação", url: "https://cnpq.br/c35", situacao: "encerrada", prazo: null, publicado_em: null, resumo: null },
    { titulo: "Chamada 20/2026 antiga", url: "https://cnpq.br/c20", situacao: "aberta", prazo: "2026-11-30", publicado_em: null, resumo: null },
  ] } });

  it("mantém a chamada sem prazo mesmo que o modelo a julgue encerrada, e registra o motivo de cada descarte", async () => {
    const r = await extrairChamadas(pagina, { nome: "CNPq", agencia: "CNPq", somenteAbertas: true }, "2026-12-16", falso);
    expect(r.chamadas.map((c) => c.url)).toEqual(["https://cnpq.br/c35"]);
    expect(r.ignoradas).toEqual([{ titulo: "Chamada 20/2026 antiga", motivo: "prazo vencido (2026-11-30)" }]);
  });

  it("em página mista, a marcação de encerrada descarta", async () => {
    const r = await extrairChamadas(pagina, { nome: "X", agencia: "X" }, "2026-12-16", falso);
    expect(r.chamadas).toEqual([]);
    expect(r.ignoradas.map((i) => i.motivo)).toEqual(["marcada como encerrada", "prazo vencido (2026-11-30)"]);
  });
});

import { dataAparece } from "@/lib/radar/extrair";

describe("prazo só vale se estiver escrito na página", () => {
  it("reconhece os formatos usuais em português, francês e inglês", () => {
    expect(dataAparece("Inscrições até 30/01/2027.", "2027-01-30")).toBe(true);
    expect(dataAparece("prazo: 5/3/2027", "2027-03-05")).toBe(true);
    expect(dataAparece("Submissão até 12 de março de 2027", "2027-03-12")).toBe(true);
    expect(dataAparece("Clôture le 1er décembre 2026 à 13h", "2026-12-01")).toBe(true);
    expect(dataAparece("Deadline: January 14, 2027", "2027-01-14")).toBe(true);
    expect(dataAparece("Publicado em 15/12/2026", "2026-03-31")).toBe(false);
  });

  it("anula o prazo inventado e mantém a chamada", async () => {
    const pagina = htmlParaTexto(`<a href="/c35">Chamada CNPq 35/2026</a> Publicado em 15/12/2026`, "https://cnpq.br/");
    const falso: ChamarModelo = async () => ({ modelo: "r", dados: { chamadas: [
      { titulo: "Chamada CNPq 35/2026", url: "https://cnpq.br/c35", situacao: "aberta", prazo: "2026-03-31", publicado_em: null, resumo: null },
    ] } });
    const r = await extrairChamadas(pagina, { nome: "CNPq", agencia: "CNPq", somenteAbertas: true }, "2026-12-16", falso);
    expect(r.chamadas).toHaveLength(1);
    expect(r.chamadas[0]!.prazo).toBeNull();
  });
});

import { triagemPessoal } from "@/lib/radar/triagem";

describe("triagem pela base de cada conta", () => {
  const areas = [{ area_id: 1, termos: ["realidade virtual"] }];
  it("a mesma chamada tem nota diferente conforme a base da conta", () => {
    expect(triagemPessoal(areas, new Map([[1, 10], [2, 10]]))).toBe(1);
    expect(triagemPessoal(areas, new Map([[1, 1], [2, 10]]))).toBe(0.55);
    expect(triagemPessoal(areas, new Map())).toBe(0.5);
    expect(triagemPessoal([], new Map([[1, 5]]))).toBe(0);
  });
});
