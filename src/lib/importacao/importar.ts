import type { SupabaseClient } from "@supabase/supabase-js";
import { lerXmlLattes } from "@/lib/lattes/arquivo";
import { parseLattesXml, type CurriculoLattes } from "@/lib/lattes/parser";
import { sugerirCompetencias, type Area } from "@/lib/competencias/sugerir";
import { lerPlanilhaPesquisadores } from "@/lib/planilha/ler";
import { extrairTexto, identificarPesquisador, tipoPorNome, type PesquisadorConhecido } from "@/lib/documentos/texto";
import { dividirEmTrechos, normalizarTexto } from "@/lib/normalizar";

export interface ResultadoImportacao {
  arquivo: string;
  status: "processado" | "revisao" | "erro" | "duplicado";
  mensagem: string;
  pesquisadorId?: string | null;
  criados: number;
  atualizados: number;
}

interface Contagem { criados: number; atualizados: number; pesquisadorId: string | null; mensagem: string; status: "processado" | "revisao" }

const TAMANHO_MAXIMO = 20 * 1024 * 1024;

/** Pasta da conta no armazenamento: cada conta só lê e grava dentro da própria pasta (regra do bucket). */
export async function pastaDaConta(db: SupabaseClient): Promise<string> {
  const { data } = await db.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Entre de novo.");
  return data.user.id;
}

export async function sha256(dados: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new Uint8Array(dados));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function falhou(erro: { message: string } | null, contexto: string) {
  if (erro) throw new Error(`${contexto}: ${erro.message}`);
}

async function pessoasConhecidas(db: SupabaseClient): Promise<PesquisadorConhecido[]> {
  // Só a base da própria conta: a base compartilhada por outra conta é apenas consultada.
  const { data, error } = await db.from("pesquisadores").select("id, nome_normalizado, lattes_id, orcid, email").eq("dono_id", await pastaDaConta(db));
  falhou(error, "Leitura dos pesquisadores");
  return data ?? [];
}

async function areasDaTaxonomia(db: SupabaseClient): Promise<Area[]> {
  const { data, error } = await db.from("areas_competencia").select("id, nome, termos_busca");
  falhou(error, "Leitura da taxonomia");
  return data ?? [];
}

async function gravarTrechos(db: SupabaseClient, pesquisadorId: string, documentoId: string, origem: string, texto: string) {
  const linhas = dividirEmTrechos(texto).map((conteudo) => ({ pesquisador_id: pesquisadorId, documento_id: documentoId, origem, conteudo }));
  for (let i = 0; i < linhas.length; i += 200) {
    const { error } = await db.from("trechos").insert(linhas.slice(i, i + 200));
    falhou(error, "Gravação dos trechos");
  }
  return linhas.length;
}

/** Acha o pesquisador do currículo (Lattes, ORCID ou nome) ou cria um registro novo. */
async function pesquisadorDoCurriculo(db: SupabaseClient, cv: CurriculoLattes): Promise<{ id: string; criado: boolean }> {
  const pessoas = await pessoasConhecidas(db);
  const nome = normalizarTexto(cv.nome);
  const achado =
    pessoas.find((p) => cv.lattesId && p.lattes_id === cv.lattesId) ??
    pessoas.find((p) => cv.orcid && p.orcid === cv.orcid) ??
    pessoas.find((p) => p.nome_normalizado === nome);
  if (achado) return { id: achado.id, criado: false };
  const { data, error } = await db
    .from("pesquisadores")
    .insert({
      nome: cv.nome,
      nome_normalizado: nome,
      lattes_id: cv.lattesId,
      lattes_url: cv.lattesId ? `http://lattes.cnpq.br/${cv.lattesId}` : null,
      orcid: cv.orcid,
      confianca_perfil: "Baixa",
      observacoes: "Criado a partir da importação do currículo Lattes. Validar áreas e notas.",
    })
    .select("id")
    .single();
  falhou(error, "Criação do pesquisador");
  return { id: data!.id as string, criado: true };
}

async function importarLattes(db: SupabaseClient, bytes: Uint8Array, documentoId: string): Promise<Contagem> {
  const cv = parseLattesXml(lerXmlLattes(bytes));
  const { id, criado } = await pesquisadorDoCurriculo(db, cv);

  const { data: atual } = await db.from("pesquisadores").select("orcid, lattes_id").eq("id", id).single();
  const { error: eUpd } = await db
    .from("pesquisadores")
    .update({
      resumo_lattes: cv.resumo,
      lattes_atualizado_em: cv.atualizadoEm,
      ...(atual && !atual.orcid && cv.orcid ? { orcid: cv.orcid } : {}),
      ...(atual && !atual.lattes_id && cv.lattesId ? { lattes_id: cv.lattesId } : {}),
    })
    .eq("id", id);
  falhou(eUpd, "Atualização do pesquisador");

  const producoes = cv.producoes.map((p) => ({
    pesquisador_id: id,
    tipo: p.tipo,
    titulo: p.titulo,
    titulo_normalizado: normalizarTexto(p.titulo),
    ano: p.ano,
    veiculo: p.veiculo,
    doi: p.doi,
    palavras_chave: p.palavrasChave,
    papel: p.papel,
    documento_id: documentoId,
  }));
  let novasProducoes = 0;
  for (let i = 0; i < producoes.length; i += 300) {
    const { data, error } = await db
      .from("producoes")
      .upsert(producoes.slice(i, i + 300), { onConflict: "pesquisador_id,tipo,titulo_normalizado,ano", ignoreDuplicates: true })
      .select("id");
    falhou(error, "Gravação das produções");
    novasProducoes += data?.length ?? 0;
  }

  const sugestoes = sugerirCompetencias(cv, await areasDaTaxonomia(db));
  const { data: existentes } = await db.from("pesquisador_competencias").select("area_id").eq("pesquisador_id", id);
  const jaTem = new Set((existentes ?? []).map((e) => e.area_id as number));
  for (const s of sugestoes) {
    const valores = { score_sugerido: s.scoreSugerido, evidencias_sugeridas: s.evidencias };
    const { error } = jaTem.has(s.areaId)
      ? await db.from("pesquisador_competencias").update(valores).eq("pesquisador_id", id).eq("area_id", s.areaId)
      : await db.from("pesquisador_competencias").insert({ pesquisador_id: id, area_id: s.areaId, origem: "lattes", ...valores });
    falhou(error, "Gravação das notas sugeridas");
  }

  const textoBusca = [cv.resumo ?? "", ...cv.areasAtuacao, ...cv.producoes.map((p) => [p.titulo, ...p.palavrasChave].join(". "))].join(". ");
  await gravarTrechos(db, id, documentoId, "lattes", textoBusca);

  return {
    status: "processado",
    pesquisadorId: id,
    criados: (criado ? 1 : 0) + novasProducoes,
    atualizados: criado ? 0 : 1,
    mensagem: `${criado ? "Pesquisador criado" : "Pesquisador atualizado"}: ${cv.nome}. ${novasProducoes} produções novas de ${cv.producoes.length} lidas; notas sugeridas em ${sugestoes.filter((s) => s.scoreSugerido > 0).length} áreas.`,
  };
}

async function importarPlanilha(db: SupabaseClient, bytes: Uint8Array): Promise<Contagem> {
  const conteudo = await lerPlanilhaPesquisadores(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  let criados = 0;
  let atualizados = 0;

  if (conteudo.areas.length) {
    const { error } = await db.from("areas_competencia").upsert(conteudo.areas, { onConflict: "nome" });
    falhou(error, "Gravação da taxonomia");
  }

  const pessoas = await pessoasConhecidas(db);
  const { data: comCodigo } = await db.from("pesquisadores").select("id, codigo_planilha").eq("dono_id", await pastaDaConta(db)).not("codigo_planilha", "is", null);
  const porCodigo = new Map((comCodigo ?? []).map((p) => [p.codigo_planilha as number, p.id as string]));
  const idPorCodigo = new Map<number, string>();

  for (const perfil of conteudo.perfis) {
    const { codigo, ...resto } = perfil;
    const linha = { ...resto, codigo_planilha: codigo, nome_normalizado: normalizarTexto(perfil.nome) };
    const existente =
      (codigo !== null ? porCodigo.get(codigo) : undefined) ??
      pessoas.find((p) => (perfil.lattes_id && p.lattes_id === perfil.lattes_id) || (perfil.email && p.email === perfil.email))?.id;
    if (existente) {
      const { error } = await db.from("pesquisadores").update(linha).eq("id", existente);
      falhou(error, `Atualização de ${perfil.nome}`);
      atualizados++;
      if (codigo !== null) idPorCodigo.set(codigo, existente);
    } else {
      const { data, error } = await db.from("pesquisadores").insert(linha).select("id").single();
      falhou(error, `Inclusão de ${perfil.nome}`);
      criados++;
      if (codigo !== null) idPorCodigo.set(codigo, data!.id as string);
    }
  }

  if (conteudo.notas.length) {
    const areas = await areasDaTaxonomia(db);
    const areaPorNome = new Map(areas.map((a) => [normalizarTexto(a.nome), a.id]));
    const { data: manuais } = await db.from("pesquisador_competencias").select("pesquisador_id, area_id").eq("dono_id", await pastaDaConta(db)).eq("origem", "manual");
    const protegidas = new Set((manuais ?? []).map((m) => `${m.pesquisador_id}:${m.area_id}`));
    const linhas = conteudo.notas.flatMap((n) => {
      const pesquisadorId = idPorCodigo.get(n.codigo);
      const areaId = areaPorNome.get(normalizarTexto(n.area));
      if (!pesquisadorId || !areaId || protegidas.has(`${pesquisadorId}:${areaId}`)) return [];
      return [{ pesquisador_id: pesquisadorId, area_id: areaId, score: n.score, origem: "planilha" }];
    });
    const { error } = await db.from("pesquisador_competencias").upsert(linhas, { onConflict: "pesquisador_id,area_id" });
    falhou(error, "Gravação da matriz de competências");
  }

  const avisos = conteudo.avisos.length ? ` Avisos: ${conteudo.avisos.slice(0, 5).join(" ")}` : "";
  return {
    status: "processado",
    pesquisadorId: null,
    criados,
    atualizados,
    mensagem: `${conteudo.perfis.length} perfis lidos (${criados} novos, ${atualizados} atualizados), ${conteudo.notas.length} notas de competência.${avisos}`,
  };
}

async function importarTexto(db: SupabaseClient, tipo: "pdf" | "docx" | "texto", bytes: Uint8Array, documentoId: string, escolhido?: string | null): Promise<Contagem> {
  const texto = await extrairTexto(tipo, bytes);
  if (!texto.trim()) {
    return { status: "revisao", pesquisadorId: null, criados: 0, atualizados: 0, mensagem: "Não foi possível extrair texto (o PDF pode ser uma imagem escaneada)." };
  }
  let pesquisadorId = escolhido ?? null;
  let motivo = "escolhido no envio";
  if (!pesquisadorId) {
    const id = identificarPesquisador(texto, await pessoasConhecidas(db));
    if (!id.pesquisadorId) {
      return {
        status: "revisao",
        pesquisadorId: null,
        criados: 0,
        atualizados: 0,
        mensagem: id.motivo === "ambiguo" ? "O texto cita mais de um pesquisador da base. Envie de novo escolhendo a quem o documento pertence." : "Não encontrei a quem o documento pertence. Envie de novo escolhendo o pesquisador.",
      };
    }
    pesquisadorId = id.pesquisadorId;
    motivo = `identificado por ${id.motivo}`;
  }
  const n = await gravarTrechos(db, pesquisadorId, documentoId, tipo, texto);
  return { status: "processado", pesquisadorId, criados: n, atualizados: 0, mensagem: `Documento vinculado (${motivo}); ${n} trechos de texto gravados para busca.` };
}

export async function importarArquivo(
  db: SupabaseClient,
  arquivo: { nome: string; bytes: Uint8Array },
  opcoes: { pesquisadorId?: string | null; enviadoPor?: string | null } = {},
): Promise<ResultadoImportacao> {
  const base = { arquivo: arquivo.nome, criados: 0, atualizados: 0 };
  const tipo = tipoPorNome(arquivo.nome);
  if (!tipo) return { ...base, status: "erro", mensagem: "Formato não aceito. Use .xml ou .zip do Lattes, .xlsx, .pdf, .docx ou .txt." };
  if (arquivo.bytes.byteLength > TAMANHO_MAXIMO) return { ...base, status: "erro", mensagem: "Arquivo acima de 20 MB." };

  const hash = await sha256(arquivo.bytes);
  const { data: repetido } = await db.from("documentos").select("id, status").eq("sha256", hash).maybeSingle();
  if (repetido && repetido.status !== "erro") {
    return { ...base, status: "duplicado", mensagem: "Este mesmo arquivo já foi importado antes; nada foi alterado." };
  }
  if (repetido) await db.from("documentos").delete().eq("id", repetido.id);

  const nomeSeguro = arquivo.nome.normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-80);
  const caminho = `${await pastaDaConta(db)}/${new Date().getFullYear()}/${hash.slice(0, 16)}-${nomeSeguro}`;
  const { error: eUp } = await db.storage.from("documentos").upload(caminho, arquivo.bytes, { upsert: Boolean(repetido) });
  if (eUp) return { ...base, status: "erro", mensagem: `Falha ao guardar o arquivo: ${eUp.message}` };

  const { data: doc, error: eDoc } = await db
    .from("documentos")
    .insert({ tipo, nome_arquivo: arquivo.nome, storage_path: caminho, sha256: hash, tamanho_bytes: arquivo.bytes.byteLength, enviado_por: opcoes.enviadoPor ?? null })
    .select("id")
    .single();
  if (eDoc || !doc) return { ...base, status: "erro", mensagem: `Falha ao registrar o documento: ${eDoc?.message}` };

  try {
    const r =
      tipo === "lattes_xml" ? await importarLattes(db, arquivo.bytes, doc.id)
      : tipo === "planilha" ? await importarPlanilha(db, arquivo.bytes)
      : await importarTexto(db, tipo, arquivo.bytes, doc.id, opcoes.pesquisadorId);
    await db.from("documentos").update({ status: r.status, mensagem: r.mensagem, pesquisador_id: r.pesquisadorId, registros_criados: r.criados, registros_atualizados: r.atualizados }).eq("id", doc.id);
    return { ...base, ...r };
  } catch (e) {
    const mensagem = (e as Error).message;
    await db.from("documentos").update({ status: "erro", mensagem }).eq("id", doc.id);
    return { ...base, status: "erro", mensagem };
  }
}
