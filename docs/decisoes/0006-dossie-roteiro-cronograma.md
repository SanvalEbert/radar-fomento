# 0006 · Dossiê do edital: minuta-roteiro, anexos e cronograma

## Contexto
O grupo de pesquisadores precisa de um norte para escrever a proposta: o que o edital e os anexos pedem, como cada parte será avaliada, quem escreve o quê e até quando. A proposta é editada fora do sistema e enviada pelo proponente na plataforma da agência.

## Decisões
- **Minuta-roteiro em Word.** Gerada a partir do PDF do edital, dos anexos guardados, da equipe sugerida pelo match (sem os nomes marcados como indicação incorreta) e de uma ideia opcional do grupo. Não exige projeto pronto. O conteúdo fica em `minutas.conteudo` (tipo `roteiro`) e o .docx é montado sob demanda em `/api/editais/[id]/minuta/[minutaId]/docx`, com o cronograma atual. Não há editor nem novo upload.
- **Duas chamadas em paralelo ao modelo** (seções; visão geral, documentos e orçamento) para caber no limite de 300 s da função.
- **Anexos.** Ao ler um edital do radar, o sistema procura na página da chamada os links de formulários, modelos, termos e planilhas (até 8) e os guarda em `edital_anexos`. A pessoa também pode enviar anexos. PDFs acima de 4 MB, .docx e .xlsx vão ao modelo como texto; .doc, .xls e .odt ficam guardados e geram alerta no roteiro.
- **Prazo confirmado.** O prazo lido do edital pode divergir da página da agência; a tela mostra a divergência e a pessoa confirma o prazo (`editais.prazo_confirmado`), que passa a valer para avisos e plano.
- **Plano interno** (`edital_tarefas`) de trás para frente a partir do prazo confirmado, com margem de 2 dias; comprimido quando falta menos de 30 dias. Reconfirmar o prazo refaz só as tarefas abertas e mantém responsáveis.
- **Agenda .ics** com marcos do edital e tarefas abertas, lembrete na véspera.
- **Avisos por e-mail** incluem as tarefas de hoje e de amanhã. O envio usa o Gmail (SMTP com senha de app; `SMTP_USUARIO`, `SMTP_SENHA`) quando configurado, ou o Resend.
