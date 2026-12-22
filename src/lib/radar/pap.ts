import type { Buscar } from "./pagina";

/**
 * PAP — Plataforma de Apoio ao Pesquisador (MCTI). Fonte complementar: reúne chamadas de agências e FAPs
 * que o radar não coleta diretamente. O site é montado por JavaScript a partir de /api/editais (sem
 * documentação pública). Usamos só os dados dos editais, que são públicos; o link gravado é o do edital
 * na agência, e a origem fica registrada no resumo.
 */
export const API_PAP = "https://pap.mcti.gov.br/api/editais?limit=200";

export interface ItemPap {
  chave?: string; fonte?: string; agencia_nome?: string; esfera?: string | null; uf_restricao?: string | null;
  titulo?: string; numero?: string | null; url?: string | null; descricao?: string | null; publico?: string | null;
  data_inicio?: string | null; data_fim?: string | null; status_radar?: string | null;
  prazo_tipo?: string | null; proximo_corte?: string | null; publico_alvo?: string[] | null;
}

export interface ChamadaPap { titulo: string; url: string; prazo: string | null; publicado_em: string | null; resumo: string | null; agencia: string }

const limpo = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

/** Agências que já têm coletor próprio no radar mantêm o mesmo nome; as demais aparecem com o nome informado pelo PAP (FAPEMIG, FAPERJ...). */
const NOMES: Record<string, string> = { cnpq: "CNPq", capes: "CAPES", finep: "FINEP", embrapii: "EMBRAPII", fapesp: "FAPESP", fapesb: "FAPESB" };

export const agenciaPap = (fonte?: string, nome?: string | null) =>
  NOMES[(fonte ?? "").toLowerCase()] ?? (limpo(nome) || (fonte ? fonte.toUpperCase() : "Demais FAPs"));

const data = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/** Chave de comparação de títulos entre fontes (sem acento, caixa, pontuação e espaços). */
export function chaveTitulo(titulo: string): string {
  return titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function interpretarPap(itens: ItemPap[], hoje: string): ChamadaPap[] {
  const saida: ChamadaPap[] = [];
  for (const i of itens) {
    const url = limpo(i.url);
    const titulo = limpo(i.titulo);
    if (!/^https?:\/\//.test(url) || !titulo) continue;
    if (i.status_radar && i.status_radar !== "aberto") continue;
    const prazo = data(i.proximo_corte) ?? data(i.data_fim);
    if (prazo && prazo < hoje) continue;
    const sigla = limpo(i.agencia_nome) || (i.fonte ?? "").toUpperCase();
    const prazoTexto = i.prazo_tipo === "continuo" ? "Fluxo contínuo." : !prazo ? "Prazo a confirmar no edital." : i.proximo_corte ? `Próximo corte: ${prazo}.` : "";
    const partes = [
      `${sigla}${i.esfera ? ` · ${limpo(i.esfera)}` : ""}.`,
      i.publico ? `Público: ${limpo(i.publico).slice(0, 200)}` : "",
      prazoTexto,
      limpo(i.descricao).slice(0, 380),
      "Origem: PAP/MCTI.",
    ];
    saida.push({
      titulo: (!sigla || titulo.toUpperCase().includes(sigla.toUpperCase()) ? titulo : `${sigla} · ${titulo}`).slice(0, 300),
      url,
      prazo,
      publicado_em: data(i.data_inicio),
      resumo: partes.filter(Boolean).join(" ").slice(0, 700) || null,
      agencia: agenciaPap(i.fonte, i.agencia_nome),
    });
  }
  return saida;
}

export async function buscarPap(hoje: string, buscar: Buscar = fetch): Promise<ChamadaPap[]> {
  const r = await buscar(API_PAP, { headers: { accept: "application/json", "user-agent": "RadarDeFomento/1.0 (+https://fomento.sanvalebert.com.br/manual)" }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`O PAP/MCTI respondeu ${r.status}.`);
  const json = (await r.json()) as unknown;
  const itens = Array.isArray(json) ? json : ((json as { editais?: ItemPap[] }).editais ?? []);
  if (!Array.isArray(itens)) throw new Error("O PAP/MCTI respondeu num formato não reconhecido.");
  return interpretarPap(itens as ItemPap[], hoje);
}
