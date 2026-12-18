import { normalizarTexto } from "@/lib/normalizar";
import { situacaoDe, type RegrasEquipe } from "./regras";

export type Titulacao = "doutorado" | "mestrado" | "graduacao" | "estudante" | "indefinida";

/** Lê a titulação do campo de formação da base (texto livre). */
export function classificarTitulacao(formacao: string | null): Titulacao {
  const f = normalizarTexto(formacao ?? "");
  if (!f) return "indefinida";
  if (/\b(doutorando|mestrando|graduando|discente|iniciacao cientifica|em andamento|em formacao|estudante|aluno|aluna)\b/.test(f)) return "estudante";
  if (/\b(pos doutor|doutorado|doutor|phd|ph d)\b/.test(f)) return "doutorado";
  if (/\bmestrado|mestre\b/.test(f)) return "mestrado";
  if (/\b(engenharia|bacharel|licenciatura|graduacao|tecnologo|ciencia da computacao|sistemas de informacao)\b/.test(f)) return "graduacao";
  return "indefinida";
}

export const TITULACAO: Record<Titulacao, string> = { doutorado: "Doutorado", mestrado: "Mestrado", graduacao: "Graduação", estudante: "Estudante", indefinida: "A confirmar" };

export interface CandidatoTime {
  pesquisador_id: string;
  nome: string;
  formacao: string | null;
  aderencia: number;
  avaliacao_humana: string | null;
  areas: { area_id: number; nome: string; peso: number; nota: number }[];
}

export interface MembroTime {
  pesquisador_id: string;
  nome: string;
  titulacao: Titulacao;
  papel: "Coordenação" | "Pesquisador(a)" | "Estudante";
  aderencia: number;
  motivo: string;
}

export interface Time {
  membros: MembroTime[];
  limite: number;
  limiteDoEdital: boolean;
  areasCobertas: string[];
  areasDescobertas: string[];
  alertas: string[];
}

const LIMITE_PADRAO = 6;
const MINIMO_ADERENCIA = 0.3;
const MINIMO_ESTUDANTE = 0.2;

/**
 * Monta o time de maior aderência a partir do match, respeitando as regras do edital:
 * coordenação por quem tem doutorado, cobertura das áreas do edital, vagas para estudantes quando o edital permite.
 * Nomes marcados como indicação incorreta ficam de fora; os marcados como corretos têm prioridade.
 */
export function montarTime(candidatos: CandidatoTime[], regras: RegrasEquipe | null): Time {
  const alertas: string[] = [];
  const limiteDoEdital = Boolean(regras?.tamanho_maximo);
  const limite = regras?.tamanho_maximo ?? LIMITE_PADRAO;
  const validos = candidatos
    .filter((c) => c.avaliacao_humana !== "incorreta")
    .map((c) => ({ ...c, titulacao: classificarTitulacao(c.formacao), confirmado: c.avaliacao_humana === "correta" }))
    .sort((a, b) => Number(b.confirmado) - Number(a.confirmado) || b.aderencia - a.aderencia);

  const exigeDoutor = /doutor/i.test(regras?.coordenacao ?? "") || !regras;
  const coordenador = validos.find((c) => c.titulacao === "doutorado") ?? (exigeDoutor ? undefined : validos.find((c) => c.titulacao !== "estudante"));
  if (!coordenador) alertas.push("Nenhum candidato com doutorado na base para coordenar. Confirme a titulação dos nomes ou convide um coordenador de fora da base.");

  const estudantesPermitidos = (["estudantes_graduacao", "estudantes_mestrado", "estudantes_doutorado"] as const).some((c) => ["permitido", "obrigatorio"].includes(situacaoDe(regras, c)));
  const estudantesVedados = (["estudantes_graduacao", "estudantes_mestrado", "estudantes_doutorado"] as const).every((c) => situacaoDe(regras, c) === "vedado");
  const vagasEstudante = estudantesPermitidos ? Math.min(2, Math.max(0, limite - 3)) : 0;

  const membros: MembroTime[] = [];
  const cobertas = new Set<number>();
  const cobrir = (c: CandidatoTime) => c.areas.filter((a) => a.nota >= 2).forEach((a) => cobertas.add(a.area_id));
  const areasDe = (c: CandidatoTime) => c.areas.filter((a) => a.nota >= 2).sort((x, y) => y.peso - x.peso).map((a) => a.nome);

  if (coordenador) {
    membros.push({ pesquisador_id: coordenador.pesquisador_id, nome: coordenador.nome, titulacao: coordenador.titulacao, papel: "Coordenação", aderencia: coordenador.aderencia, motivo: `Maior aderência com doutorado${areasDe(coordenador).length ? `; ${areasDe(coordenador).slice(0, 2).join(", ")}` : ""}` });
    cobrir(coordenador);
  }

  // Pesquisadores: a cada vaga, quem soma mais áreas ainda descobertas; no empate, maior aderência.
  // Entra quem tem aderência mínima, ou quem cobre uma área do edital que o coordenador não cobre.
  const cobreArea = (c: CandidatoTime) => c.areas.some((a) => a.nota >= 2 && !cobertas.has(a.area_id));
  const pesquisadores = validos.filter((c) => c !== coordenador && c.titulacao !== "estudante" && (c.confirmado || c.aderencia >= MINIMO_ADERENCIA || (c.aderencia >= MINIMO_ESTUDANTE && cobreArea(c))));
  while (membros.length < limite - vagasEstudante && pesquisadores.length) {
    pesquisadores.sort((a, b) => {
      const novas = (c: CandidatoTime) => c.areas.filter((x) => x.nota >= 2 && !cobertas.has(x.area_id)).reduce((s, x) => s + x.peso, 0);
      return Number(b.confirmado) - Number(a.confirmado) || novas(b) - novas(a) || b.aderencia - a.aderencia;
    });
    const p = pesquisadores.shift()!;
    const novas = p.areas.filter((x) => x.nota >= 2 && !cobertas.has(x.area_id)).map((x) => x.nome);
    membros.push({ pesquisador_id: p.pesquisador_id, nome: p.nome, titulacao: p.titulacao, papel: "Pesquisador(a)", aderencia: p.aderencia, motivo: novas.length ? `Cobre ${novas.join(", ")}` : `Aderência ${p.aderencia.toFixed(2).replace(".", ",")}${areasDe(p).length ? `; ${areasDe(p)[0]}` : ""}` });
    cobrir(p);
  }

  if (vagasEstudante) {
    const estudantes = validos.filter((c) => c.titulacao === "estudante" && (c.confirmado || c.aderencia >= MINIMO_ESTUDANTE)).slice(0, vagasEstudante);
    for (const s of estudantes) {
      membros.push({ pesquisador_id: s.pesquisador_id, nome: s.nome, titulacao: s.titulacao, papel: "Estudante", aderencia: s.aderencia, motivo: "Estudante da base com aderência ao tema; confirme o nível (graduação, mestrado, doutorado) e a bolsa" });
      cobrir(s);
    }
    if (estudantes.length < vagasEstudante) alertas.push(`O edital permite estudantes, e a base tem ${estudantes.length === 0 ? "nenhum" : `só ${estudantes.length}`} com aderência ao tema. Considere convidar estudantes dos programas de pós-graduação.`);
  } else if (estudantesVedados) {
    alertas.push("O edital não admite estudantes na equipe.");
  }

  const todasAreas = new Map<number, { nome: string; peso: number }>();
  for (const c of candidatos) for (const a of c.areas) todasAreas.set(a.area_id, { nome: a.nome, peso: a.peso });
  const descobertas = [...todasAreas.entries()].filter(([id]) => !cobertas.has(id)).sort((a, b) => b[1].peso - a[1].peso).map(([, a]) => a.nome);
  if (regras?.tamanho_minimo && membros.length < regras.tamanho_minimo) alertas.push(`O edital pede ao menos ${regras.tamanho_minimo} membros; a base oferece ${membros.length} com aderência. Complete com convidados.`);
  if (descobertas.length) alertas.push(`Áreas do edital sem nota 2 ou mais na equipe: ${descobertas.join(", ")}.`);

  return { membros, limite, limiteDoEdital, areasCobertas: [...cobertas].map((id) => todasAreas.get(id)?.nome ?? String(id)), areasDescobertas: descobertas, alertas };
}
