# 0004 · Jornada de oportunidades e navegação do Radar Diário

## Decisão

- O Radar Diário é a página inicial. Quando existe coleta concluída, mostra as oportunidades cuja última coleta ocorreu no intervalo da varredura; a visão de histórico mostra a base acumulada.
- Limpar resultados altera apenas a visualização; não exclui oportunidades, editais, candidatos, minutas ou coletas. Uma nova consulta manual navega para a última consulta concluída.
- Limpar filtros restaura a visualização padrão do modo escolhido. A busca por área filtra os IDs da taxonomia já registrados na triagem preliminar em `areas_triagem`, em combinação com agência, situação e modo de consulta. As etiquetas de competência dos resultados também são atalhos para esse filtro. Não é uma nova varredura nem uma análise integral dos editais.
- A jornada principal (Radar, análise, candidatos, minuta, cronograma) fica exclusivamente no cabeçalho e permanece disponível nas páginas auxiliares. O menu lateral é reservado à gestão de pesquisadores e competências, importação de Lattes e documentos e fontes de fomento. As etapas usam âncoras do mesmo edital quando ele está selecionado; sem edital selecionado, o usuário escolhe um na lista.
- Há atalhos de início, topo e final da página, compatíveis com navegação por teclado e preferência de movimento reduzido.

## Limites

A visão de histórico é a base acumulada, e não uma reprodução imutável de cada varredura. O intervalo temporal da última varredura usa os registros já existentes, sem migração de banco; coletas simultâneas podem se sobrepor. O acesso e os papéis atuais não mudam.
