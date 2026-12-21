import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChamarModelo } from "@/lib/ia/modelo";
import { chamarClaude } from "@/lib/ia/modelo";
import { baixar, decodificarHtml, ehPdf, htmlParaTexto, type Buscar } from "./pagina";
import { extrairChamadas } from "./extrair";
import { triar, type AreaComCobertura } from "./triagem";
import { buscarTopicosFT, type ParametrosFT } from "./funding-tenders";
import { buscarFinep } from "./finep";
import { buscarPap, chaveTitulo } from "./pap";
import { montarListagem, type ParametrosSitemap } from "./sitemap";

export interface Fonte { id: number; nome: string; agencia: string; url: string; tipo?: "pagina" | "ft_api" | "finep_api" | "sitemap" | "pap_api"; parametros?: ParametrosFT & Partial<ParametrosSitemap> & { somente_abertas?: boolean } }

export interface ResultadoFonte { fonte: string; status: "ok" | "erro"; novas: number; atualizadas: number; mensagem: string; ignoradas?: { titulo: string; motivo: string }[] }

export interface Dependencias { buscar?: Buscar; chamar?: ChamarModelo; hoje?: string }

export function hojeBahia(data = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(data);
}

export async function areasComCobertura(db: SupabaseClient): Promise<AreaComCobertura[]> {
  const [{ data: areas, error }, { data: notas }] = await Promise.all([
    db.from("areas_competencia").select("id, nome, termos_busca"),
    db.from("pesquisador_competencias").select("area_id, score").gte("score", 2),
  ]);
  if (error) throw new Error(`Leitura da taxonomia: ${error.message}`);
  const contagem = new Map<number, number>();
  for (const n of notas ?? []) contagem.set(n.area_id, (contagem.get(n.area_id) ?? 0) + 1);
  return (areas ?? []).map((a) => ({ ...a, cobertura: contagem.get(a.id) ?? 0 }));
}

export async function coletarFonte(db: SupabaseClient, fonte: Fonte, areas: AreaComCobertura[], deps: Dependencias = {}): Promise<ResultadoFonte> {
  const hoje = deps.hoje ?? hojeBahia();
  const base = { fonte: fonte.nome, novas: 0, atualizadas: 0 };
  let resultado: ResultadoFonte;
  try {
    let chamadas: { titulo: string; url: string; prazo: string | null; publicado_em: string | null; resumo: string | null; agencia?: string }[];
    let descartadas = 0;
    let ignoradas: { titulo: string; motivo: string }[] = [];
    const alvo = { ...fonte, somenteAbertas: Boolean(fonte.parametros?.somente_abertas) };
    if (fonte.tipo === "ft_api") {
      chamadas = await buscarTopicosFT(fonte.parametros ?? {}, hoje, deps.buscar);
    } else if (fonte.tipo === "finep_api") {
      chamadas = await buscarFinep(hoje, deps.buscar);
    } else if (fonte.tipo === "pap_api") {
      chamadas = await buscarPap(hoje, deps.buscar);
      // Fonte complementar: não regrava chamadas que outra fonte já trouxe (mesmo link ou mesmo título).
      const { data: outras, error: eOutras } = await db.from("oportunidades").select("url, titulo").neq("fonte_id", fonte.id);
      if (eOutras) throw new Error(`Leitura das chamadas das outras fontes: ${eOutras.message}`);
      const links = new Set((outras ?? []).map((o) => (o.url as string).replace(/\/+$/, "").toLowerCase()));
      const titulos = new Set((outras ?? []).map((o) => chaveTitulo(o.titulo as string)));
      const antes = chamadas.length;
      chamadas = chamadas.filter((c) => !links.has(c.url.replace(/\/+$/, "").toLowerCase()) && !titulos.has(chaveTitulo(c.titulo)) && !titulos.has(chaveTitulo(c.titulo.replace(/^[^·]+ · /, ""))));
      ignoradas = antes > chamadas.length ? [{ titulo: `${antes - chamadas.length} chamadas`, motivo: "já trazidas por outra fonte do radar" }] : [];
    } else if (fonte.tipo === "sitemap") {
      const p = fonte.parametros as ParametrosSitemap;
      if (!p?.sitemap || !p?.prefixo) throw new Error("Fonte do tipo sitemap sem os parâmetros sitemap e prefixo.");
      const listagem = await montarListagem(p, hoje, deps.buscar);
      if (!listagem.links.size) throw new Error("Nenhuma chamada recente no sitemap da fonte.");
      ({ chamadas, descartadas, ignoradas } = await extrairChamadas(listagem, alvo, hoje, deps.chamar ?? chamarClaude));
    } else {
      const pagina = await baixar(fonte.url, deps.buscar);
      if (ehPdf(pagina.tipo, pagina.bytes)) throw new Error("O endereço da fonte aponta para um PDF, não para uma página de listagem.");
      const texto = htmlParaTexto(decodificarHtml(pagina.bytes, pagina.tipo), pagina.urlFinal);
      ({ chamadas, descartadas, ignoradas } = await extrairChamadas(texto, alvo, hoje, deps.chamar ?? chamarClaude));
    }

    // Busca as já conhecidas pela fonte (uma lista longa de URLs no filtro estoura o tamanho da requisição).
    const { data: existentes, error: eEx } = await db.from("oportunidades").select("url").eq("fonte_id", fonte.id);
    if (eEx) throw new Error(`Leitura das chamadas já conhecidas: ${eEx.message}`);
    const conhecidas = new Set((existentes ?? []).map((e) => e.url as string));
    const agora = new Date().toISOString();
    // Uma mesma chamada pode aparecer duas vezes na fonte; o banco recusa o lote inteiro se houver URL repetida.
    chamadas = chamadas.filter((c, i) => chamadas.findIndex((x) => x.url === c.url) === i);
    const linhas = chamadas.map((c) => {
      const t = triar(`${c.titulo} ${c.resumo ?? ""}`, areas);
      return { fonte_id: fonte.id, titulo: c.titulo, url: c.url, agencia: c.agencia ?? fonte.agencia, prazo: c.prazo, publicado_em: c.publicado_em, resumo: c.resumo, areas_triagem: t.areas, ultima_coleta: agora };
    });
    if (linhas.length) {
      const { error } = await db.from("oportunidades").upsert(linhas, { onConflict: "url" });
      if (error) throw new Error(`Gravação: ${error.message}`);
    }
    const novas = linhas.filter((l) => !conhecidas.has(l.url)).length;
    resultado = { ...base, status: "ok", ignoradas, novas, atualizadas: linhas.length - novas, mensagem: `${linhas.length} chamadas abertas (${novas} novas)${descartadas ? `; ${descartadas} ignoradas por estarem encerradas, vencidas ou sem link na página` : ""}.` };
  } catch (e) {
    resultado = { ...base, status: "erro", mensagem: (e as Error).message };
  }
  await db.from("fontes").update({ ultima_coleta: new Date().toISOString(), ultimo_status: resultado.status, ultima_mensagem: resultado.mensagem, itens_ultima_coleta: resultado.novas + resultado.atualizadas, ultimas_ignoradas: resultado.ignoradas ?? [] }).eq("id", fonte.id);
  return resultado;
}

/** Roda todas as fontes ativas em paralelo e registra a coleta. Uma fonte com erro não impede as outras. */
export async function coletarTodas(db: SupabaseClient, origem: "agendada" | "manual", deps: Dependencias = {}) {
  const { data: registro } = await db.from("coletas").insert({ origem }).select("id").single();
  const { data: fontes, error } = await db.from("fontes").select("id, nome, agencia, url, tipo, parametros").eq("ativa", true).order("id");
  if (error) throw new Error(`Leitura das fontes: ${error.message}`);
  const areas = await areasComCobertura(db);
  const resultados = await Promise.all((fontes ?? []).map((f) => coletarFonte(db, f as Fonte, areas, deps)));
  const resumo = {
    novas: resultados.reduce((s, r) => s + r.novas, 0),
    atualizadas: resultados.reduce((s, r) => s + r.atualizadas, 0),
    fontes_com_erro: resultados.filter((r) => r.status === "erro").length,
  };
  if (registro) await db.from("coletas").update({ ...resumo, terminada_em: new Date().toISOString(), detalhes: resultados }).eq("id", registro.id);
  return { ...resumo, resultados };
}
