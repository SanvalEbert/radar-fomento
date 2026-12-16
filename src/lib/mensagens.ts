/** Resume erros técnicos para a interface, inclusive mensagens gravadas antes da correção. */
export function mensagemAmigavel(erro: unknown): string {
  const texto = erro instanceof Error ? erro.message : typeof erro === "string" ? erro : "Erro inesperado.";
  if (/invalid_type|expected array|ZodError|too_big|invalid_format/i.test(texto)) {
    return "A IA retornou dados em formato incompatível. Clique em Ler edital para tentar novamente.";
  }
  if (/tool_choice|invalid_request_error/i.test(texto)) {
    return "A IA rejeitou a configuração da leitura. Tente novamente após atualizar a página.";
  }
  if (/^(\d{3}\s+)?\{.*(?:request_id|error)/s.test(texto) || /request_id:|APIError/i.test(texto)) {
    return "Não foi possível concluir a comunicação com a IA. Tente novamente.";
  }
  if (texto.length > 240) return "Não foi possível concluir a operação. Tente novamente.";
  return texto;
}
