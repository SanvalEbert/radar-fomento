# 0003 · Radar diário de editais

**Situação:** aceita (16/12/2026)

## Decisão
- O radar só **coleta e faz triagem**: título, agência, link, prazo, resumo e áreas encontradas. A leitura completa do edital (fase 2) acontece quando um editor seleciona a chamada em `/radar` (“Ler edital”).
- Fontes priorizadas pela coordenação: FAPESB, CNPq, CAPES, FINEP, EMBRAPII, FAPESP, demais FAPs (via CONFAP), ANR, ERC e Horizon Europe. MCTI fica cadastrado e desativado, porque suas chamadas saem como MCTI/CNPq e MCTI/FINEP.
- Páginas de listagem: o HTML vira texto com os links marcados; um modelo rápido extrai as chamadas abertas; só são aceitos links que existem na página (evita links inventados).
- ERC e Horizon Europe: busca pública do portal Funding & Tenders, sem modelo de linguagem.
- Triagem determinística: área mais citada pesa 0,5 + 0,5 × (pesquisadores com nota ≥ 2 nela ÷ maior cobertura), mais 0,1 por área extra (até 0,2).
- Agendamento: Vercel Cron às 09:00 UTC (06:00 em Salvador), rota protegida por `CRON_SECRET`, gravação com a chave de serviço do Supabase.
- Alertas: prazos a 7, 3 e 1 dia e chamadas novas com triagem ≥ 0,5, em um e-mail diário aos editores via Resend, sem repetir (`alertas_enviados`). Sem Resend configurado, nada é enviado e tudo segue visível na tela.

## Consequências
- Uma fonte que mude o layout pode passar a devolver zero chamadas ou erro; a tela mostra o resultado de cada fonte na última varredura.
- Quando a página da chamada não tem PDF, o leitor recebe o texto da página; o editor pode enviar o PDF à mão em Editais.
