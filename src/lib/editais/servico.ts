import { normalizarTexto } from "@/lib/normalizar";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Anexo, ChamarModelo } from "@/lib/ia/modelo";
import { chamarClaude } from "@/lib/ia/modelo";
import { pastaDaConta, sha256 } from "@/lib/importacao/importar";
import { extrairTexto } from "@/lib/documentos/texto";
import { calcularMatch, type EditalParaMatch, type PesquisadorParaMatch } from "@/lib/match/calcular";
import { gerarMinuta, type EditalParaMinuta } from "@/lib/minuta/gerar";
import { gerarRoteiro, type MembroEquipe } from "@/lib/minuta/roteiro";
import { documentosDoEdital } from "./anexos";
import { extrairRegrasEquipe, type RegrasEquipe } from "@/lib/equipe/regras";
import { extrairProdutos, type Produtos } from "./produtos";
import { montarTime, type CandidatoTime, type Time } from "@/lib/equipe/time";
import { lerEdital } from "./ler";

const ACEITOS = ["pdf", "docx", "txt"] as const;

function falhou(erro: { message: string } | null, contexto: string) {
  if (erro) throw new Error(`${contexto}: ${erro.message}`);
}

export async function anexoDoArquivo(nome: string, bytes: Uint8Array): Promise<Anexo> {
  const ext = nome.toLowerCase().split(".").pop() as (typeof ACEITOS)[number];
  if (!ACEITOS.includes(ext)) throw new Error("Envie o arquivo em PDF, Word (.docx) ou texto (.txt).");
  if (ext === "pdf") return { tipo: "pdf", base64: Buffer.from(bytes).toString("base64"), titulo: nome };
  const texto = await extrairTexto(ext === "docx" ? "docx" : "texto", bytes);
  if (!texto.trim()) throw new Error("Não foi possível extrair texto do arquivo.");
  return { tipo: "texto", texto, titulo: nome };
}

export async function guardarArquivo(db: SupabaseClient, nome: string, bytes: Uint8Array, tipo: "edital" | "projeto" | "anexo", enviadoPor: string | null) {
  const hash = await sha256(bytes);
  const { data: existente } = await db.from("documentos").select("id").eq("sha256", hash).maybeSingle();
  if (existente) return { id: existente.id as string, novo: false };
  const caminho = `${await pastaDaConta(db)}/${tipo}s/${new Date().getFullYear()}/${hash.slice(0, 16)}-${nome.normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-80)}`;
  const { error: eUp } = await db.storage.from("documentos").upload(caminho, bytes, { upsert: true });
  falhou(eUp, "Falha ao guardar o arquivo");
  const { data, error } = await db.from("documentos").insert({ tipo, nome_arquivo: nome, storage_path: caminho, sha256: hash, tamanho_bytes: bytes.byteLength, enviado_por: enviadoPor, status: "processado" }).select("id").single();
  falhou(error, "Falha ao registrar o documento");
  return { id: data!.id as string, novo: true };
}

export async function importarEdital(
  db: SupabaseClient,
  arquivo: { nome: string; bytes: Uint8Array },
  enviadoPor: string | null,
  chamar: ChamarModelo = chamarClaude,
): Promise<{ editalId: string; jaExistia: boolean }> {
  if (arquivo.bytes.byteLength > 20 * 1024 * 1024) throw new Error("Arquivo acima de 20 MB.");
  const anexo = await anexoDoArquivo(arquivo.nome, arquivo.bytes);
  const doc = await guardarArquivo(db, arquivo.nome, arquivo.bytes, "edital", enviadoPor);
  if (!doc.novo) {
    const { data: ja } = await db.from("editais").select("id").eq("documento_id", doc.id).maybeSingle();
    if (ja) return { editalId: ja.id as string, jaExistia: true };
  }
  const { data: areas, error: eA } = await db.from("areas_competencia").select("id, nome, escopo").order("ordem");
  falhou(eA, "Leitura da taxonomia");
  // Verifica o limite (só existe se a conta tiver cota) e registra o uso só depois da leitura bem-sucedida.
  const { error: eCota } = await db.rpc("verificar_cota", { p_tipo: "leituras" });
  if (eCota) throw new Error(eCota.message);
  const lido = await lerEdital(anexo, areas ?? [], chamar);
  await db.rpc("registrar_uso", { p_tipo: "leituras" });
  const { modelo, observacoes, ...campos } = lido;
  const { data, error } = await db
    .from("editais")
    .insert({ ...campos, documento_id: doc.id, modelo_leitura: modelo, lido_em: new Date().toISOString(), resumo: [campos.resumo, ...observacoes.map((o) => `Atenção: ${o}`)].join("\n") })
    .select("id")
    .single();
  falhou(error, "Gravação do edital");
  await recalcularMatch(db, data!.id as string);
  return { editalId: data!.id as string, jaExistia: false };
}

export async function recalcularMatch(db: SupabaseClient, editalId: string) {
  const [{ data: edital, error: eE }, { data: pessoas, error: eP }, { data: areas }, { data: producoes }] = await Promise.all([
    db.from("editais").select("areas_relacionadas, palavras_chave, linhas_tematicas, elegibilidade").eq("id", editalId).single(),
    db.from("pesquisadores").select("id, nome, instituicao, formacao, confianca_perfil, lattes_atualizado_em, areas_principais, subcompetencias, metodos_tecnologias, dominios_aplicacao, evidencias, resumo_lattes, pesquisador_competencias(area_id, score, score_sugerido)").eq("ativo", true),
    db.from("areas_competencia").select("id, nome"),
    db.from("producoes").select("pesquisador_id, titulo, ano, palavras_chave"),
  ]);
  falhou(eE, "Leitura do edital");
  falhou(eP, "Leitura dos pesquisadores");
  const porPessoa = new Map<string, PesquisadorParaMatch["producoes"]>();
  for (const pr of producoes ?? []) {
    const lista = porPessoa.get(pr.pesquisador_id) ?? [];
    lista.push({ titulo: pr.titulo, ano: pr.ano, palavras_chave: pr.palavras_chave });
    porPessoa.set(pr.pesquisador_id, lista);
  }
  const entrada: PesquisadorParaMatch[] = (pessoas ?? []).map((p) => ({
    id: p.id, nome: p.nome, instituicao: p.instituicao, formacao: p.formacao, confianca_perfil: p.confianca_perfil, lattes_atualizado_em: p.lattes_atualizado_em,
    textos: [p.areas_principais, p.subcompetencias, p.metodos_tecnologias, p.dominios_aplicacao, p.evidencias, p.resumo_lattes],
    producoes: porPessoa.get(p.id) ?? [],
    competencias: p.pesquisador_competencias ?? [],
  }));
  const candidatos = calcularMatch(edital as EditalParaMatch, entrada, new Map((areas ?? []).map((a) => [a.id as number, a.nome as string])));
  const { error: eDel } = await db.from("edital_candidatos").delete().eq("edital_id", editalId).not("pesquisador_id", "in", `(${candidatos.map((c) => c.pesquisador_id).join(",") || "00000000-0000-0000-0000-000000000000"})`);
  falhou(eDel, "Limpeza dos candidatos");
  if (candidatos.length) {
    const { error } = await db.from("edital_candidatos").upsert(
      candidatos.map((c) => ({ edital_id: editalId, ...c, calculado_em: new Date().toISOString() })),
      { onConflict: "edital_id,pesquisador_id" },
    );
    falhou(error, "Gravação dos candidatos");
  }
  return candidatos.length;
}

export async function criarMinuta(
  db: SupabaseClient,
  editalId: string,
  arquivo: { nome: string; bytes: Uint8Array },
  enviadoPor: string | null,
  chamar: ChamarModelo = chamarClaude,
) {
  const anexo = await anexoDoArquivo(arquivo.nome, arquivo.bytes);
  const { data: edital, error } = await db
    .from("editais")
    .select("titulo, objetivo, linhas_tematicas, criterios_avaliacao, secoes_formulario, documentos_exigidos, elegibilidade, valores, vigencia_meses")
    .eq("id", editalId)
    .single();
  falhou(error, "Leitura do edital");
  const doc = await guardarArquivo(db, arquivo.nome, arquivo.bytes, "projeto", enviadoPor);
  const { error: eCota } = await db.rpc("verificar_cota", { p_tipo: "minutas" });
  if (eCota) throw new Error(eCota.message);
  const minuta = await gerarMinuta(edital as EditalParaMinuta, anexo, chamar);
  await db.rpc("registrar_uso", { p_tipo: "minutas" });
  const { data, error: eM } = await db
    .from("minutas")
    .insert({ edital_id: editalId, projeto_documento_id: doc.id, titulo_projeto: minuta.titulo_projeto, secoes: minuta.secoes, alertas: minuta.alertas, modelo: minuta.modelo })
    .select("id")
    .single();
  falhou(eM, "Gravação da minuta");
  await db.from("editais").update({ status: "minuta_em_preparo" }).eq("id", editalId).eq("status", "em_analise");
  return data!.id as string;
}

/**
 * Minuta-roteiro: lê o edital e os anexos guardados, junta a equipe sugerida pelo match
 * (sem os nomes marcados como indicação incorreta) e gera o roteiro para o grupo. Não exige projeto pronto.
 */
export async function criarRoteiro(db: SupabaseClient, editalId: string, ideia: string | null, chamar: ChamarModelo = chamarClaude) {
  const { data: edital, error } = await db
    .from("editais")
    .select("titulo, objetivo, linhas_tematicas, criterios_avaliacao, secoes_formulario, documentos_exigidos, elegibilidade, valores, vigencia_meses")
    .eq("id", editalId)
    .single();
  falhou(error, "Leitura do edital");
  const { data: regrasLinha } = await db.from("editais").select("regras_equipe, produtos").eq("id", editalId).single();
  const time = await timeDoEdital(db, editalId, (regrasLinha?.regras_equipe ?? null) as RegrasEquipe | null);
  const equipe: MembroEquipe[] = time.membros.map((m) => ({ nome: m.nome, formacao: time.candidatos.find((c) => c.pesquisador_id === m.pesquisador_id)?.formacao ?? null, papel_sugerido: m.papel, aderencia: m.aderencia, justificativa: [m.motivo] }));
  const { conteudos, naoLidos } = await documentosDoEdital(db, editalId);
  const { error: eCota } = await db.rpc("verificar_cota", { p_tipo: "minutas" });
  if (eCota) throw new Error(eCota.message);
  const roteiro = await gerarRoteiro(edital as EditalParaMinuta, conteudos, equipe, ideia, chamar, ((regrasLinha?.produtos ?? null) as Produtos | null)?.produtos ?? []);
  await db.rpc("registrar_uso", { p_tipo: "minutas" });
  const { modelo, ...conteudo } = roteiro;
  if (naoLidos.length) conteudo.alertas = [...conteudo.alertas, `Arquivos guardados que não puderam ser lidos (formato antigo ou protegido): ${naoLidos.join("; ")}. Converta para PDF ou .docx e envie de novo.`];
  const { data, error: eM } = await db
    .from("minutas")
    .insert({ edital_id: editalId, tipo: "roteiro", titulo_projeto: roteiro.titulo_sugerido, conteudo, ideia: ideia?.trim() || null, secoes: [], alertas: conteudo.alertas, modelo })
    .select("id")
    .single();
  falhou(eM, "Gravação do roteiro");
  await db.from("editais").update({ status: "minuta_em_preparo" }).eq("id", editalId).eq("status", "em_analise");
  return data!.id as string;
}

/** Lê do edital e dos anexos as regras de composição da equipe e guarda no edital. */
export async function analisarRegrasEquipe(db: SupabaseClient, editalId: string, chamar: ChamarModelo = chamarClaude) {
  const { conteudos } = await documentosDoEdital(db, editalId);
  const regras = await extrairRegrasEquipe(conteudos, chamar);
  const { error } = await db.from("editais").update({ regras_equipe: regras, regras_equipe_em: new Date().toISOString() }).eq("id", editalId);
  falhou(error, "Gravação das regras de equipe");
  return regras;
}

/** Candidatos do match no formato do montador de time. */
export async function timeDoEdital(db: SupabaseClient, editalId: string, regras: RegrasEquipe | null): Promise<Time & { candidatos: CandidatoTime[] }> {
  const { data } = await db
    .from("edital_candidatos")
    .select("pesquisador_id, aderencia, avaliacao_humana, detalhes, pesquisadores(nome, formacao)")
    .eq("edital_id", editalId)
    .order("aderencia", { ascending: false })
    .limit(40);
  const candidatos: CandidatoTime[] = (data ?? []).map((c) => {
    const p = c.pesquisadores as unknown as { nome: string; formacao: string | null } | null;
    const d = c.detalhes as { areas?: CandidatoTime["areas"] } | null;
    return { pesquisador_id: c.pesquisador_id as string, nome: p?.nome ?? "sem nome", formacao: p?.formacao ?? null, aderencia: Number(c.aderencia), avaliacao_humana: c.avaliacao_humana as string | null, areas: d?.areas ?? [] };
  });
  return { ...montarTime(candidatos, regras), candidatos };
}

/** Identifica, no edital e nos anexos, os produtos que a pesquisa pode gerar, e guarda no edital. */
export async function analisarProdutos(db: SupabaseClient, editalId: string, chamar: ChamarModelo = chamarClaude) {
  const [{ conteudos }, { data: areas }] = await Promise.all([
    documentosDoEdital(db, editalId),
    db.from("areas_competencia").select("nome").order("ordem"),
  ]);
  const produtos = await extrairProdutos(conteudos, (areas ?? []).map((a) => a.nome as string), chamar);
  const { error } = await db.from("editais").update({ produtos, produtos_em: new Date().toISOString() }).eq("id", editalId);
  falhou(error, "Gravação dos produtos");
  return produtos;
}

export interface Contribuinte { pesquisador_id: string; nome: string; nota: number }

/** Para cada produto, quem da base visível (própria ou compartilhada) tem nota 2 ou 3 nas áreas do produto. */
export async function contribuintesPorProduto(db: SupabaseClient, produtos: Produtos | null): Promise<Contribuinte[][]> {
  if (!produtos?.produtos.length) return [];
  const { data: areas } = await db.from("areas_competencia").select("id, nome");
  const idPorNome = new Map((areas ?? []).map((a) => [normalizarTexto(a.nome as string), a.id as number]));
  const ids = [...new Set(produtos.produtos.flatMap((p) => p.areas.map((n) => idPorNome.get(normalizarTexto(n))).filter((x): x is number => x !== undefined)))];
  if (!ids.length) return produtos.produtos.map(() => []);
  const { data } = await db
    .from("pesquisador_competencias")
    .select("pesquisador_id, area_id, score, score_sugerido, pesquisadores!inner(nome, ativo)")
    .in("area_id", ids);
  const linhas = (data ?? []).map((l) => ({
    pesquisador_id: l.pesquisador_id as string,
    area_id: l.area_id as number,
    nota: Number(l.score ?? (l.score_sugerido != null ? Number(l.score_sugerido) * 0.8 : 0)),
    nome: (l.pesquisadores as unknown as { nome: string; ativo: boolean }).nome,
    ativo: (l.pesquisadores as unknown as { nome: string; ativo: boolean }).ativo,
  })).filter((l) => l.ativo && l.nota >= 2);
  return produtos.produtos.map((p) => {
    const alvo = new Set(p.areas.map((n) => idPorNome.get(normalizarTexto(n))).filter((x): x is number => x !== undefined));
    const porPessoa = new Map<string, Contribuinte>();
    for (const l of linhas.filter((x) => alvo.has(x.area_id))) {
      const atual = porPessoa.get(l.pesquisador_id);
      // Soma das notas nas áreas do produto: quem cobre mais áreas vem primeiro.
      porPessoa.set(l.pesquisador_id, { pesquisador_id: l.pesquisador_id, nome: l.nome, nota: (atual?.nota ?? 0) + l.nota });
    }
    return [...porPessoa.values()].sort((a, b) => b.nota - a.nota || a.nome.localeCompare(b.nome)).slice(0, 5);
  });
}
