/** Agenda .ics (RFC 5545) com eventos de dia inteiro: marcos do edital e tarefas do plano interno. */
export interface EventoAgenda { id: string; titulo: string; data: string; descricao?: string | null }

function escapar(texto: string) {
  return texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Quebra linhas acima de 75 octetos, como pede a norma. */
function dobrar(linha: string) {
  const bytes = new TextEncoder().encode(linha);
  if (bytes.length <= 75) return linha;
  const partes: string[] = [];
  let atual = "";
  for (const ch of linha) {
    if (new TextEncoder().encode(atual + ch).length > (partes.length ? 74 : 75)) { partes.push(atual); atual = ""; }
    atual += ch;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

export function gerarIcs(nome: string, eventos: EventoAgenda[], agora = new Date()): string {
  const carimbo = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const linhas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar de Fomento//Cronograma//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapar(nome)}`,
  ];
  for (const e of eventos) {
    const inicio = e.data.replace(/-/g, "");
    const fim = new Date(Date.parse(`${e.data}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
    linhas.push(
      "BEGIN:VEVENT", `UID:${e.id}@radar-fomento`, `DTSTAMP:${carimbo}`,
      `DTSTART;VALUE=DATE:${inicio}`, `DTEND;VALUE=DATE:${fim}`, `SUMMARY:${escapar(e.titulo)}`,
      ...(e.descricao ? [`DESCRIPTION:${escapar(e.descricao)}`] : []),
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(e.titulo)}`, "TRIGGER:-P1D", "END:VALARM",
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}
