"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function pedir(url: string, init: RequestInit) {
  const r = await fetch(url, init);
  const json = await r.json().catch(() => ({ erro: "Resposta inválida do servidor." }));
  if (!r.ok) throw new Error(json.erro ?? "Falha na operação.");
  return json;
}

const erroEstilo = { margin: 0, width: "100%", color: "var(--laranja-texto)" } as const;

/** Busca os anexos na página da chamada ou recebe um anexo enviado pela pessoa. */
export function AnexosDoEdital({ editalId, temOrigem }: { editalId: string; temOrigem: boolean }) {
  const [estado, setEstado] = useState<"parado" | "buscando" | "enviando">("parado");
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();

  async function buscar() {
    setEstado("buscando"); setErro(null); setMensagem(null);
    try {
      const r = await pedir(`/api/editais/${editalId}/anexos`, { method: "POST" }) as { encontrados: number; guardados: string[]; falhas: string[] };
      setMensagem(r.encontrados
        ? `${r.guardados.length} de ${r.encontrados} anexos guardados.${r.falhas.length ? ` Não foi possível baixar: ${r.falhas.join("; ")}` : ""}`
        : "A página da chamada não tem anexos em link direto. Se houver, envie o arquivo abaixo.");
      router.refresh();
    } catch (e) { setErro((e as Error).message); }
    setEstado("parado");
  }

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return;
    setEstado("enviando"); setErro(null); setMensagem(null);
    const form = new FormData();
    form.append("arquivo", arquivo);
    try {
      await pedir(`/api/editais/${editalId}/anexos`, { method: "POST", body: form });
      setMensagem(`${arquivo.name} guardado.`);
      router.refresh();
    } catch (e) { setErro((e as Error).message); }
    setEstado("parado");
  }

  return (
    <div className="filtros">
      {temOrigem && <button className="botao secundario" type="button" onClick={buscar} disabled={estado !== "parado"}>{estado === "buscando" ? "Procurando…" : "Buscar anexos na página da chamada"}</button>}
      <div>
        <label htmlFor={`anexo-${editalId}`}>ENVIAR UM ANEXO (PDF, WORD, EXCEL)</label>
        <input id={`anexo-${editalId}`} type="file" accept=".pdf,.docx,.xlsx,.doc,.xls,.odt,.txt" disabled={estado !== "parado"} onChange={(e) => { enviar(e.target.files?.[0]); e.target.value = ""; }} style={{ paddingTop: 10 }} />
      </div>
      {mensagem && <p role="status" style={{ margin: 0, width: "100%", color: "var(--texto-2)" }}>{mensagem}</p>}
      {erro && <p role="alert" style={erroEstilo}>{erro}</p>}
    </div>
  );
}

/** Gera a minuta-roteiro a partir do edital, dos anexos e da equipe; a ideia do grupo é opcional. */
export function GerarRoteiro({ editalId, anexos }: { editalId: string; anexos: number }) {
  const [ideia, setIdeia] = useState("");
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();

  async function gerar() {
    setGerando(true); setErro(null);
    try {
      const { minutaId } = await pedir(`/api/editais/${editalId}/roteiro`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ideia }) });
      router.push(`/editais/${editalId}/minuta/${minutaId}`);
      router.refresh();
    } catch (e) { setErro((e as Error).message); setGerando(false); }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <label htmlFor={`ideia-${editalId}`}>IDEIA DO GRUPO (OPCIONAL)</label>
      <textarea id={`ideia-${editalId}`} value={ideia} onChange={(e) => setIdeia(e.target.value)} rows={3} maxLength={4000}
        placeholder="Ex.: monitoramento de alagamentos em Salvador com sensores de baixo custo e modelos de previsão. Sem ideia definida, o roteiro orienta a construção a partir das linhas do edital."
        style={{ font: "inherit", fontSize: 14, padding: 10, border: "1px solid var(--linha-forte)", background: "var(--menu)", color: "var(--texto)", resize: "vertical" }} />
      <div className="filtros">
        <button className="botao" type="button" onClick={gerar} disabled={gerando}>{gerando ? "Gerando roteiro…" : "Gerar minuta-roteiro"}</button>
        <span className="fraco" style={{ fontSize: 13 }}>Usa o edital{anexos ? ` e ${anexos} ${anexos === 1 ? "anexo" : "anexos"}` : ""}, a equipe do match e o cronograma.</span>
      </div>
      {gerando && <p role="status" style={{ margin: 0, color: "var(--texto-2)" }}>Lendo o edital e os anexos e montando o roteiro seção por seção. Leva de 2 a 4 minutos; não feche a página.</p>}
      {erro && <p role="alert" style={erroEstilo}>{erro}</p>}
    </div>
  );
}

/** Confirma o prazo de submissão e gera o plano interno de trás para frente. */
export function ConfirmarPrazo({ editalId, sugerido, confirmado, temTarefas }: { editalId: string; sugerido: string | null; confirmado: string | null; temTarefas: boolean }) {
  const [prazo, setPrazo] = useState(confirmado ?? sugerido ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();

  async function confirmar() {
    setSalvando(true); setErro(null);
    try {
      await pedir(`/api/editais/${editalId}/cronograma`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prazo }) });
      router.refresh();
    } catch (e) { setErro((e as Error).message); }
    setSalvando(false);
  }

  return (
    <div className="filtros">
      <div>
        <label htmlFor={`prazo-${editalId}`}>PRAZO DE SUBMISSÃO</label>
        <input id={`prazo-${editalId}`} type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
      </div>
      <button className="botao" type="button" onClick={confirmar} disabled={salvando || !prazo}>
        {salvando ? "Salvando…" : confirmado ? (temTarefas ? "Atualizar prazo e refazer tarefas abertas" : "Gerar plano interno") : "Confirmar prazo e gerar plano"}
      </button>
      {erro && <p role="alert" style={erroEstilo}>{erro}</p>}
    </div>
  );
}

export interface TarefaTela { id: string; titulo: string; descricao: string | null; responsavel: string | null; data: string; concluida: boolean }

/** Linha do plano interno: marcar como feita, mudar data e responsável. */
export function LinhaTarefa({ editalId, tarefa, hoje }: { editalId: string; tarefa: TarefaTela; hoje: string }) {
  const [t, setT] = useState(tarefa);
  const [erro, setErro] = useState(false);

  async function salvar(mudanca: Partial<TarefaTela>) {
    const anterior = t;
    setT({ ...t, ...mudanca });
    try {
      await pedir(`/api/editais/${editalId}/tarefas/${t.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(mudanca) });
      setErro(false);
    } catch { setT(anterior); setErro(true); }
  }

  const atrasada = !t.concluida && t.data < hoje;
  return (
    <tr style={{ opacity: t.concluida ? 0.55 : 1 }}>
      <td className="tarefa-feita"><input type="checkbox" className="caixa-marcar" aria-label={`Marcar "${t.titulo}" como feita`} checked={t.concluida} onChange={(e) => salvar({ concluida: e.target.checked })} /></td>
      <td className="tarefa-data">
        <input type="date" aria-label={`Data de "${t.titulo}"`} defaultValue={t.data} onBlur={(e) => e.target.value && e.target.value !== t.data && salvar({ data: e.target.value })}
          className="campo-tarefa" style={{ color: atrasada ? "var(--laranja-texto)" : undefined }} />
      </td>
      <th scope="row" className="tarefa-nome" style={{ fontWeight: 500 }}>
        {t.titulo}
        {t.descricao && <div className="fraco" style={{ fontSize: 12, fontWeight: 400 }}>{t.descricao}</div>}
        {atrasada && <div style={{ fontSize: 12, color: "var(--laranja-texto)" }}>atrasada</div>}
      </th>
      <td className="tarefa-resp">
        <input aria-label={`Responsável por "${t.titulo}"`} defaultValue={t.responsavel ?? ""} placeholder="a definir" maxLength={120}
          onBlur={(e) => e.target.value.trim() !== (t.responsavel ?? "") && salvar({ responsavel: e.target.value.trim() || null })}
          className="campo-tarefa" style={{ width: "100%" }} />
        {erro && <span className="fraco" style={{ fontSize: 11 }}>não salvou</span>}
      </td>
    </tr>
  );
}

/** Lê do edital as regras de composição da equipe (tamanho, estudantes, empresas). */
export function AnalisarRegrasEquipe({ editalId, jaLidas }: { editalId: string; jaLidas: boolean }) {
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();
  async function ler() {
    setLendo(true); setErro(null);
    try {
      await pedir(`/api/editais/${editalId}/equipe`, { method: "POST" });
      router.refresh();
    } catch (e) { setErro((e as Error).message); }
    setLendo(false);
  }
  return (
    <div className="filtros">
      <button className={`botao${jaLidas ? " secundario" : ""}`} type="button" onClick={ler} disabled={lendo}>{lendo ? "Lendo as regras…" : jaLidas ? "Ler as regras de novo" : "Ler regras de equipe do edital"}</button>
      {lendo && <span className="fraco" role="status" style={{ fontSize: 13 }}>Lendo o edital e os anexos. Leva cerca de 1 minuto.</span>}
      {erro && <p role="alert" style={erroEstilo}>{erro}</p>}
    </div>
  );
}

const SITUACOES: [string, string][] = [["em_analise", "Em análise"], ["minuta_em_preparo", "Minuta em preparo"], ["submetido", "Submetido"], ["descartado", "Descartado"], ["encerrado", "Encerrado"]];

/** Situação do edital, alterada pela pessoa (Submetido, Descartado, Encerrado). */
export function SituacaoEdital({ editalId, atual }: { editalId: string; atual: string }) {
  const [valor, setValor] = useState(atual);
  const [erro, setErro] = useState(false);
  const router = useRouter();
  async function mudar(novo: string) {
    const antes = valor;
    setValor(novo);
    try {
      await pedir(`/api/editais/${editalId}/situacao`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: novo }) });
      setErro(false);
      router.refresh();
    } catch { setValor(antes); setErro(true); }
  }
  return (
    <div>
      <label htmlFor={`situacao-${editalId}`} style={{ marginBottom: 4 }}>SITUAÇÃO</label>
      <select id={`situacao-${editalId}`} value={valor} onChange={(e) => mudar(e.target.value)} style={{ minHeight: 36, fontSize: 13 }}>
        {SITUACOES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
      {erro && <div style={{ fontSize: 12, color: "var(--laranja-texto)" }}>Não foi possível salvar.</div>}
    </div>
  );
}

/** Identifica no edital e nos anexos os produtos que a pesquisa pode gerar. */
export function IdentificarProdutos({ editalId, jaLidos }: { editalId: string; jaLidos: boolean }) {
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();
  async function ler() {
    setLendo(true); setErro(null);
    try {
      await pedir(`/api/editais/${editalId}/produtos`, { method: "POST" });
      router.refresh();
    } catch (e) { setErro((e as Error).message); }
    setLendo(false);
  }
  return (
    <div className="filtros">
      <button className={`botao${jaLidos ? " secundario" : ""}`} type="button" onClick={ler} disabled={lendo}>{lendo ? "Identificando produtos…" : jaLidos ? "Identificar de novo" : "Identificar produtos da pesquisa"}</button>
      {lendo && <span className="fraco" role="status" style={{ fontSize: 13 }}>Lendo o edital e os anexos. Leva cerca de 1 minuto.</span>}
      {erro && <p role="alert" style={erroEstilo}>{erro}</p>}
    </div>
  );
}
