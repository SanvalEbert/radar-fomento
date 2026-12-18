import {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, LevelFormat, Packer, PageNumber, Paragraph,
  ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import type { Roteiro } from "./roteiro";

export interface DadosDoDocumento {
  roteiro: Roteiro;
  edital: { titulo: string; numero: string | null; agencia: string | null; plataforma: string | null; prazo: string | null; url: string | null };
  marcos: { nome: string; data: string | null }[];
  tarefas: { titulo: string; responsavel: string | null; data: string; concluida: boolean }[];
  geradoEm: Date;
}

const FONTE = "Arial";
const LARGURA = 9026; // A4 com margens de 2,54 cm
const AZUL = "1F3A5F";
const CINZA = "F2F4F7";
const borda = { style: BorderStyle.SINGLE, size: 4, color: "C9CED6" };
const bordas = { top: borda, bottom: borda, left: borda, right: borda };

const dataBr = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "não informada");

function p(texto: string, opcoes: { negrito?: boolean; italico?: boolean; cor?: string; tamanho?: number; depois?: number; junto?: boolean } = {}) {
  return new Paragraph({
    spacing: { after: opcoes.depois ?? 120 },
    keepNext: opcoes.junto,
    children: [new TextRun({ text: texto, bold: opcoes.negrito, italics: opcoes.italico, color: opcoes.cor, size: opcoes.tamanho, font: FONTE })],
  });
}

/** Parágrafo com rótulo em negrito seguido do texto. */
function rotulo(nome: string, texto: string) {
  return new Paragraph({
    spacing: { after: 100 },
    children: [new TextRun({ text: `${nome}: `, bold: true, font: FONTE }), new TextRun({ text: texto || "não informado no edital", font: FONTE })],
  });
}

function itens(lista: string[], vazio = "Nenhum item informado.") {
  if (!lista.length) return [p(vazio, { italico: true, cor: "5B6472" })];
  return lista.map((t) => new Paragraph({ numbering: { reference: "marcadores", level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: t, font: FONTE })] }));
}

function celula(texto: string, largura: number, cabecalho = false) {
  return new TableCell({
    borders: bordas,
    width: { size: largura, type: WidthType.DXA },
    shading: cabecalho ? { fill: AZUL, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    children: [new Paragraph({ children: [new TextRun({ text: texto, bold: cabecalho, color: cabecalho ? "FFFFFF" : undefined, size: 19, font: FONTE })] })],
  });
}

function tabela(colunas: { titulo: string; largura: number }[], linhas: string[][]) {
  const larguras = colunas.map((c) => c.largura);
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA },
    columnWidths: larguras,
    rows: [
      new TableRow({ tableHeader: true, children: colunas.map((c) => celula(c.titulo, c.largura, true)) }),
      ...linhas.map((l) => new TableRow({ children: l.map((t, i) => celula(t, larguras[i]!)) })),
    ],
  });
}

/** Caixa sombreada para o texto inicial, que o grupo reescreve. */
function caixa(texto: string) {
  const paragrafos = (texto || "[O edital não dá elementos para um texto inicial nesta seção.]").split(/\n+/).filter(Boolean);
  return new Table({
    width: { size: LARGURA, type: WidthType.DXA },
    columnWidths: [LARGURA],
    rows: [new TableRow({
      children: [new TableCell({
        borders: bordas,
        width: { size: LARGURA, type: WidthType.DXA },
        shading: { fill: CINZA, type: ShadingType.CLEAR, color: "auto" },
        margins: { top: 120, bottom: 120, left: 160, right: 160 },
        children: paragrafos.map((t) => new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: t, font: FONTE, size: 21 })] })),
      })],
    })],
  });
}

const espaco = () => new Paragraph({ spacing: { after: 120 }, children: [] });

export async function roteiroParaDocx(d: DadosDoDocumento): Promise<Buffer> {
  const r = d.roteiro;
  const corpo: (Paragraph | Table)[] = [];
  const h1 = (t: string) => corpo.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] }));
  const h2 = (t: string) => corpo.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] }));

  corpo.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun("Roteiro de submissão")] }));
  corpo.push(p(d.edital.titulo, { negrito: true, tamanho: 26, depois: 200 }));
  corpo.push(rotulo("Chamada", [d.edital.agencia, d.edital.numero].filter(Boolean).join(" · ")));
  corpo.push(rotulo("Prazo de submissão", dataBr(d.edital.prazo)));
  corpo.push(rotulo("Plataforma de envio", d.edital.plataforma ?? ""));
  if (d.edital.url) corpo.push(rotulo("Página oficial", d.edital.url));
  corpo.push(rotulo("Título provisório", r.titulo_sugerido));
  corpo.push(p(`Documento gerado pelo Radar de Fomento em ${d.geradoEm.toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}. O roteiro orienta a escrita; o texto oficial do edital prevalece. A proposta é enviada pelo proponente na plataforma indicada.`, { italico: true, cor: "5B6472", tamanho: 19, depois: 240 }));

  h1("1. O que o edital espera");
  corpo.push(p(r.o_que_o_edital_espera));
  h2("Requisitos eliminatórios");
  corpo.push(...itens(r.requisitos_eliminatorios));

  h1("2. Equipe");
  if (r.equipe.length) corpo.push(tabela([{ titulo: "Pessoa", largura: 2600 }, { titulo: "Papel", largura: 1800 }, { titulo: "Contribuição para a chamada", largura: 4626 }], r.equipe.map((m) => [m.pessoa, m.papel, m.contribuicao])));
  else corpo.push(p("O match não indicou pesquisadores para este edital.", { italico: true }));
  h2("Lacunas da equipe");
  corpo.push(...itens(r.lacunas_da_equipe, "Nenhuma lacuna identificada."));

  h1("3. Roteiro por seção");
  corpo.push(p("Para cada seção: o que o edital pede, como será avaliada, quem escreve, as perguntas que o grupo responde e um texto inicial com marcadores [entre colchetes] para preencher.", { italico: true, cor: "5B6472" }));
  r.secoes.forEach((s, i) => {
    h2(`3.${i + 1} ${s.secao.replace(/^\d+\s*[.)\-–]\s*/, "")}`);
    corpo.push(rotulo("O que pedem", s.o_que_pedem));
    if (s.como_sera_avaliada) corpo.push(rotulo("Como será avaliada", s.como_sera_avaliada));
    if (s.limite) corpo.push(rotulo("Limite", s.limite));
    if (s.quem_escreve) corpo.push(rotulo("Quem escreve", s.quem_escreve));
    if (s.fonte) corpo.push(rotulo("Fonte", s.fonte));
    if (s.perguntas_orientadoras.length) {
      corpo.push(p("Perguntas para o grupo:", { negrito: true, depois: 60, junto: true }));
      corpo.push(...itens(s.perguntas_orientadoras));
    }
    corpo.push(p("Texto inicial:", { negrito: true, depois: 60, junto: true }));
    corpo.push(caixa(s.texto_inicial));
    corpo.push(espaco());
  });

  h1("4. Documentos a providenciar");
  if (r.documentos.length) corpo.push(tabela([{ titulo: "Documento", largura: 3200 }, { titulo: "Exigido em", largura: 1700 }, { titulo: "Quem providencia", largura: 1700 }, { titulo: "Observação", largura: 2426 }], r.documentos.map((x) => [x.documento, x.origem, x.quem_providencia, x.observacao])));
  else corpo.push(p("O edital não lista documentos.", { italico: true }));

  h1("5. Orçamento");
  corpo.push(rotulo("Teto", r.orcamento.teto));
  if (r.orcamento.contrapartida) corpo.push(rotulo("Contrapartida", r.orcamento.contrapartida));
  h2("Itens financiáveis");
  corpo.push(...itens(r.orcamento.itens_financiaveis));
  h2("Vedações");
  corpo.push(...itens(r.orcamento.vedacoes, "O edital não lista vedações."));

  h1("6. Cronograma");
  h2("Marcos do edital");
  if (d.marcos.length) corpo.push(tabela([{ titulo: "Marco", largura: 6526 }, { titulo: "Data", largura: 2500 }], d.marcos.map((m) => [m.nome, dataBr(m.data)])));
  else corpo.push(p("O leitor não encontrou datas no edital.", { italico: true }));
  h2("Plano interno de preparação");
  if (d.tarefas.length) corpo.push(tabela([{ titulo: "Data", largura: 1500 }, { titulo: "Tarefa", largura: 4226 }, { titulo: "Responsável", largura: 2000 }, { titulo: "Situação", largura: 1300 }], d.tarefas.map((t) => [dataBr(t.data), t.titulo, t.responsavel ?? "a definir", t.concluida ? "feita" : "aberta"])));
  else corpo.push(p("Confirme o prazo de submissão no Radar de Fomento para gerar o plano interno.", { italico: true }));

  h1("7. Pendências e alertas");
  h2("Decisões do grupo");
  corpo.push(...itens(r.pendencias, "Nenhuma pendência registrada."));
  h2("Alertas");
  corpo.push(...itens(r.alertas, "Nenhum alerta registrado."));

  const titulo = (tamanho: number, antes: number, depois: number, cor = AZUL) => ({ run: { font: FONTE, size: tamanho, bold: true, color: cor }, paragraph: { spacing: { before: antes, after: depois }, keepNext: true, keepLines: true } });
  const doc = new Document({
    creator: "Radar de Fomento",
    title: `Roteiro de submissão - ${d.edital.titulo}`,
    styles: {
      default: {
        document: { run: { font: FONTE, size: 22 } },
        title: titulo(40, 0, 160),
        heading1: { ...titulo(30, 360, 140), paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, keepLines: true, outlineLevel: 0 } },
        heading2: { ...titulo(24, 240, 100, "2E4A6B"), paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
      },
    },
    numbering: {
      config: [{ reference: "marcadores", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }],
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: "Roteiro de submissão · Radar de Fomento · página ", size: 16, color: "5B6472", font: FONTE }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "5B6472", font: FONTE })],
          })],
        }),
      },
      children: corpo,
    }],
  });
  return Packer.toBuffer(doc);
}

/** Nome de arquivo só com letras, números, espaço, ponto, hífen e sublinhado. */
export function nomeDoDocx(titulo: string) {
  const base = titulo.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w .-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 70);
  return `Roteiro de submissao - ${base || "edital"}.docx`;
}
