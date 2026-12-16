/** Resposta fictícia do leitor de editais, usada em vários testes. */
export const respostaModelo = {
  titulo: "Chamada de Pesquisa em Tecnologias Imersivas para a Educação Profissional",
  numero: "Chamada Exemplo nº 01/2027",
  agencia: "CNPq",
  plataforma_submissao: "Plataforma Carlos Chagas",
  objetivo: "Apoiar projetos de pesquisa aplicada em tecnologias imersivas e inteligência artificial para a formação profissional.",
  resumo: "Chamada fictícia usada nos testes.",
  linhas_tematicas: ["Realidade virtual na formação profissional", "Inteligência artificial aplicada à educação"],
  palavras_chave: ["realidade virtual", "inteligência artificial", "educação profissional"],
  elegibilidade: [
    { descricao: "Proponente com título de doutor", tipo: "titulacao", obrigatorio: true, valor: "doutorado" },
    { descricao: "Vínculo formal com a instituição executora", tipo: "vinculo", obrigatorio: true, valor: null },
    { descricao: "Currículo Lattes atualizado", tipo: "lattes", obrigatorio: true, valor: null },
  ],
  valores: [{ descricao: "Teto por proposta", valor_min: null, valor_max: 150000, moeda: "BRL" }],
  vigencia_meses: 24,
  itens_financiaveis: ["Custeio", "Capital"],
  documentos_exigidos: ["Anuência institucional"],
  criterios_avaliacao: [{ criterio: "Mérito científico", peso: 3 }],
  secoes_formulario: [{ nome: "Objetivos e metas", limite_caracteres: 2000, orientacao: null }],
  cronograma: [
    { nome: "Resultado preliminar", data: "2027-04-10", data_fim: null, tipo: "resultado_preliminar" },
    { nome: "Submissão de propostas", data: "2027-02-01", data_fim: "2027-03-15", tipo: "submissao" },
    { nome: "Publicação", data: "2027-01-20", data_fim: null, tipo: "publicacao" },
  ],
  areas_relacionadas: [
    { area_id: 1, peso: 3, motivo: "Tema central" },
    { area_id: 2, peso: 2, motivo: "Abordagem aceita" },
    { area_id: 1, peso: 1, motivo: "Duplicada com peso menor" },
    { area_id: 99, peso: 3, motivo: "Fora da taxonomia" },
  ],
  observacoes: ["Uma proposta por proponente"],
};
