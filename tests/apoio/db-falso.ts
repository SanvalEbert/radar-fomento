import type { SupabaseClient } from "@supabase/supabase-js";

/** Registro de uma operação feita no banco falso. */
export interface Operacao { tabela: string; acao: "select" | "insert" | "upsert" | "update" | "delete"; payload?: unknown; filtros: [string, ...unknown[]][] }

type Responder = (op: Operacao) => { data?: unknown; error?: { message: string } | null };

/**
 * Banco falso com a mesma interface encadeável do cliente Supabase.
 * Cada consulta é registrada em `ops` e respondida pela função `responder`.
 */
export function dbFalso(responder: Responder) {
  const ops: Operacao[] = [];
  const from = (tabela: string) => {
    const op: Operacao = { tabela, acao: "select", filtros: [] };
    let registrada = false;
    const b: Record<string, unknown> = {};
    const filtro = (nome: string) => (...args: unknown[]) => { op.filtros.push([nome, ...args]); return b; };
    for (const f of ["eq", "neq", "in", "gte", "lte", "is", "not", "or", "order", "limit", "single", "maybeSingle", "match"]) b[f] = filtro(f);
    b.select = (..._a: unknown[]) => { if (op.acao === "select") op.filtros.push(["select", ..._a]); return b; };
    for (const acao of ["insert", "upsert", "update", "delete"] as const) {
      b[acao] = (payload?: unknown, opcoes?: unknown) => { op.acao = acao; op.payload = payload; if (opcoes) op.filtros.push(["opcoes", opcoes]); return b; };
    }
    b.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) => {
      if (!registrada) { ops.push(op); registrada = true; }
      const r = responder(op);
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(ok, erro);
    };
    return b;
  };
  const storage = { from: () => ({ upload: async (caminho: string) => { ops.push({ tabela: "storage", acao: "insert", payload: caminho, filtros: [] }); return { error: null }; } }) };
  const auth = { getUser: async () => ({ data: { user: { id: "conta-teste" } }, error: null }) };
  const rpc = async (nome: string, args: unknown) => {
    const op: Operacao = { tabela: `rpc:${nome}`, acao: "select", payload: args, filtros: [] };
    ops.push(op);
    const r = responder(op);
    return { data: r.data ?? null, error: r.error ?? null };
  };
  return { db: { from, storage, auth, rpc } as unknown as SupabaseClient, ops };
}
