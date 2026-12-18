/**
 * Plano interno de preparação da proposta, de trás para frente a partir do prazo de submissão confirmado.
 * Se houver menos de 30 dias, as etapas são comprimidas proporcionalmente, sem datas no passado.
 */
export interface TarefaPlanejada { ordem: number; titulo: string; descricao: string; data: string }

export const MODELO: { dias: number; titulo: string; descricao: string }[] = [
  { dias: 30, titulo: "Confirmar equipe e coordenação", descricao: "Validar a lista de candidatos do match, definir quem coordena e confirmar a participação de cada pessoa." },
  { dias: 25, titulo: "Reunião de alinhamento da proposta", descricao: "Definir a ideia central, objetivos, resultados esperados e a divisão das seções do formulário." },
  { dias: 21, titulo: "Primeira versão das seções técnicas", descricao: "Cada responsável entrega o texto inicial da sua seção, seguindo o roteiro da minuta." },
  { dias: 18, titulo: "Orçamento preliminar", descricao: "Levantar itens financiáveis, contrapartida e cotações, dentro do teto e das vedações do edital." },
  { dias: 14, titulo: "Revisão técnica interna", descricao: "Leitura cruzada da proposta contra os critérios de avaliação e os limites de caracteres." },
  { dias: 10, titulo: "Cartas de anuência e documentos institucionais", descricao: "Solicitar cartas, declarações e documentos exigidos pelo edital e pelos anexos." },
  { dias: 7, titulo: "Versão final do texto", descricao: "Consolidar o texto final de todas as seções e o orçamento." },
  { dias: 5, titulo: "Cadastro e preenchimento na plataforma", descricao: "Cadastrar a proposta na plataforma indicada pelo edital e preencher os campos." },
  { dias: 3, titulo: "Assinaturas e aprovação institucional", descricao: "Obter assinaturas, aprovação da instituição e anexar os documentos." },
  { dias: 2, titulo: "Submissão (margem de 2 dias)", descricao: "Enviar a proposta e guardar o comprovante de submissão." },
];

const DIA = 86_400_000;
const somar = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA);

export function planejar(prazo: string, hoje: string): TarefaPlanejada[] {
  const disponivel = diasEntre(hoje, prazo);
  if (disponivel < 0) throw new Error("O prazo de submissão já passou.");
  const maior = MODELO[0]!.dias;
  // Com tempo suficiente, usa o modelo; com menos, comprime mantendo a ordem e sem passar de hoje.
  const fator = disponivel >= maior ? 1 : Math.max(0, disponivel - 1) / maior;
  let anterior = hoje;
  return MODELO.map((t, i) => {
    const antes = Math.round(t.dias * fator);
    let data = somar(prazo, -antes);
    if (data < hoje) data = hoje;
    if (data < anterior) data = anterior;
    if (data > prazo) data = prazo;
    anterior = data;
    return { ordem: i + 1, titulo: t.titulo, descricao: t.descricao, data };
  });
}

/** Divergência entre o prazo lido do edital e o prazo registrado pelo radar (página da agência). */
export function divergenciaDePrazo(prazoEdital: string | null, prazoRadar: string | null): string | null {
  if (!prazoEdital || !prazoRadar || prazoEdital === prazoRadar) return null;
  const d = Math.abs(diasEntre(prazoEdital, prazoRadar));
  const br = (iso: string) => iso.split("-").reverse().join("/");
  return `O edital indica ${br(prazoEdital)} e a página da agência indica ${br(prazoRadar)} (${d} ${d === 1 ? "dia" : "dias"} de diferença). Confira no texto oficial antes de confirmar.`;
}

/** Data de hoje no fuso de Salvador (AAAA-MM-DD). */
export function hojeNaBahia(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(agora);
}
