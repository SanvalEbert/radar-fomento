import ExcelJS from "exceljs";
import { extrairLattesId, normalizarOrcid, normalizarTexto } from "@/lib/normalizar";

export interface PerfilPlanilha {
  codigo: number | null;
  nome: string;
  instituicao: string | null;
  email: string | null;
  formacao: string | null;
  areas_principais: string | null;
  subcompetencias: string | null;
  metodos_tecnologias: string | null;
  dominios_aplicacao: string | null;
  evidencias: string | null;
  potencial_lideranca: string | null;
  complementaridades: string | null;
  confianca_perfil: string | null;
  orcid: string | null;
  lattes_id: string | null;
  lattes_url: string | null;
  fontes_adicionais: string[];
  observacoes: string | null;
}

export interface AreaPlanilha {
  nome: string;
  escopo: string | null;
  termos_busca: string[];
  observacao_matching: string | null;
  ordem: number;
}

export interface NotaPlanilha {
  codigo: number;
  nome: string;
  area: string;
  score: number;
}

export interface ConteudoPlanilha {
  perfis: PerfilPlanilha[];
  areas: AreaPlanilha[];
  notas: NotaPlanilha[];
  avisos: string[];
}

/** Colunas da aba Perfis, pelo nome do cabeçalho (sem acento e em minúsculas). */
const COLUNAS_PERFIL: Record<keyof Omit<PerfilPlanilha, "lattes_id" | "fontes_adicionais">, string[]> & { fontes: string[] } = {
  codigo: ["id"],
  nome: ["nome"],
  instituicao: ["instituicao vinculo publico", "instituicao"],
  email: ["contato institucional", "email", "e mail"],
  formacao: ["formacao estagio", "formacao"],
  areas_principais: ["areas principais"],
  subcompetencias: ["subcompetencias temas", "subcompetencias"],
  metodos_tecnologias: ["metodos tecnologias"],
  dominios_aplicacao: ["dominios de aplicacao"],
  evidencias: ["evidencias publicas selecionadas", "evidencias"],
  potencial_lideranca: ["potencial de lideranca"],
  complementaridades: ["complementaridades no hiive", "complementaridades"],
  confianca_perfil: ["confianca do perfil"],
  orcid: ["orcid"],
  lattes_url: ["lattes"],
  observacoes: ["observacoes"],
  fontes: ["fontes adicionais"],
};

const LIDERANCA = ["Alto", "Médio", "Emergente", "Indefinido"];
const CONFIANCA = ["Alta", "Média", "Baixa"];

function texto(v: ExcelJS.CellValue): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text.trim() || null;
    if ("result" in v) return texto(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("").trim() || null;
    if ("hyperlink" in v) return String(v.hyperlink).trim() || null;
  }
  const s = String(v).trim();
  return s ? s : null;
}

function linhas(ws: ExcelJS.Worksheet): (string | null)[][] {
  const out: (string | null)[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const valores: (string | null)[] = [];
    for (let c = 1; c <= ws.columnCount; c++) valores.push(texto(row.getCell(c).value));
    out.push(valores);
  });
  return out;
}

function aba(wb: ExcelJS.Workbook, nome: string): ExcelJS.Worksheet | undefined {
  return wb.worksheets.find((w) => normalizarTexto(w.name) === normalizarTexto(nome));
}

function deCatalogo(valor: string | null, opcoes: string[]): string | null {
  if (!valor) return null;
  return opcoes.find((o) => normalizarTexto(o) === normalizarTexto(valor)) ?? null;
}

const lista = (v: string | null) => (v ?? "").split(";").map((s) => s.trim()).filter(Boolean);

export async function lerPlanilhaPesquisadores(dados: ArrayBuffer): Promise<ConteudoPlanilha> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(dados);
  const avisos: string[] = [];

  const wsPerfis = aba(wb, "Perfis");
  if (!wsPerfis) throw new Error('A planilha precisa de uma aba chamada "Perfis".');
  const [cabecalho = [], ...corpo] = linhas(wsPerfis);
  const indice = (nomes: string[]) => cabecalho.findIndex((c) => nomes.includes(normalizarTexto(c)));
  const col = Object.fromEntries(Object.entries(COLUNAS_PERFIL).map(([k, nomes]) => [k, indice(nomes)])) as Record<keyof typeof COLUNAS_PERFIL, number>;
  if (col.nome < 0) throw new Error('A aba "Perfis" precisa de uma coluna "Nome".');
  const v = (linha: (string | null)[], k: keyof typeof COLUNAS_PERFIL) => (col[k] >= 0 ? linha[col[k]] ?? null : null);

  const perfis: PerfilPlanilha[] = corpo.flatMap((l, i) => {
    const nome = v(l, "nome");
    if (!nome) return [];
    const lid = v(l, "potencial_lideranca");
    const conf = v(l, "confianca_perfil");
    const lideranca = deCatalogo(lid, LIDERANCA);
    const confianca = deCatalogo(conf, CONFIANCA);
    if (lid && !lideranca) avisos.push(`Linha ${i + 2}: potencial de liderança "${lid}" fora da lista; ficou em branco.`);
    if (conf && !confianca) avisos.push(`Linha ${i + 2}: confiança "${conf}" fora da lista; ficou em branco.`);
    const codigo = Number(v(l, "codigo"));
    const lattesUrl = v(l, "lattes_url");
    return [{
      codigo: Number.isInteger(codigo) && codigo > 0 ? codigo : null,
      nome,
      instituicao: v(l, "instituicao"),
      email: v(l, "email")?.toLowerCase() ?? null,
      formacao: v(l, "formacao"),
      areas_principais: v(l, "areas_principais"),
      subcompetencias: v(l, "subcompetencias"),
      metodos_tecnologias: v(l, "metodos_tecnologias"),
      dominios_aplicacao: v(l, "dominios_aplicacao"),
      evidencias: v(l, "evidencias"),
      potencial_lideranca: lideranca,
      complementaridades: v(l, "complementaridades"),
      confianca_perfil: confianca,
      orcid: normalizarOrcid(v(l, "orcid")),
      lattes_id: extrairLattesId(lattesUrl),
      lattes_url: lattesUrl,
      fontes_adicionais: lista(v(l, "fontes")),
      observacoes: v(l, "observacoes"),
    }];
  });

  const areas: AreaPlanilha[] = [];
  const wsTax = aba(wb, "Taxonomia");
  if (wsTax) {
    linhas(wsTax).slice(1).forEach((l, i) => {
      if (!l[0]) return;
      areas.push({ nome: l[0], escopo: l[1] ?? null, termos_busca: lista(l[2] ?? null), observacao_matching: l[3] ?? null, ordem: i + 1 });
    });
  }

  const notas: NotaPlanilha[] = [];
  const wsMatriz = aba(wb, "Matriz Competências");
  if (wsMatriz) {
    const [cab = [], ...resto] = linhas(wsMatriz);
    const ignorar = new Set(["id", "pesquisador", "confianca do perfil", "escala", "interpretacao", ""]);
    const colunasArea = cab.map((c, i) => ({ c, i })).filter(({ c }) => c && !ignorar.has(normalizarTexto(c)));
    for (const l of resto) {
      const codigo = Number(l[0]);
      if (!l[1] || !Number.isInteger(codigo)) continue;
      for (const { c, i } of colunasArea) {
        const bruto = l[i];
        if (bruto === null || bruto === undefined) continue;
        const score = Number(bruto);
        if (!Number.isInteger(score) || score < 0 || score > 3) {
          avisos.push(`Matriz, ${l[1]}: nota "${bruto}" em ${c} fora da escala 0 a 3; ignorada.`);
          continue;
        }
        notas.push({ codigo, nome: l[1], area: c!, score });
      }
    }
  }

  return { perfis, areas, notas, avisos };
}
