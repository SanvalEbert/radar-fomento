# 0002 · Leitor de editais, match e minuta

**Data:** 16/12/2026 · **Situação:** aceita

## Contexto

A fase 2 transforma um edital em decisões: quem pode concorrer, com que equipe e o que ajustar no projeto. O edital chega como arquivo enviado pelo editor; na fase 3 o radar entregará os arquivos ao mesmo leitor.

## Decisões

1. **Modelo de linguagem só onde há interpretação de texto.** O leitor (PDF → dados do edital) e a minuta (projeto × edital) usam Claude via API, com saída JSON estruturada (`output_config.format`) e validação por esquema (Zod). A seleção forçada é incompatível com Sonnet 5.5 e a seleção automática de ferramentas não garante o tipo dos campos. Listas serializadas como JSON em texto podem ser recuperadas sem inventar dados; textos livres incompatíveis são recusados. Resposta fora do esquema é recusada, não corrigida.
2. **Match determinístico.** A aderência é calculada em código: 70% notas nas áreas que o edital pede, ponderadas pelo peso da área; 30% termos do edital no perfil e na produção dos últimos 8 anos. Nota sugerida pelo Lattes vale 80% da validada. O resultado vem com a justificativa e as pendências, e pode ser reproduzido.
3. **Pendências não eliminam.** Doutorado, vínculo e Lattes não confirmados aparecem como pendências; a coordenação sugerida é o nome mais aderente que cumpre a titulação.
4. **Avaliação humana registrada.** Cada indicação pode ser marcada como correta ou incorreta; essas marcações formam o conjunto de referência para medir a precisão do match.
5. **Conferências fora do modelo.** Limite de caracteres das seções e prazos/alertas do cronograma são calculados em código.
6. **Chave da API só no servidor** (variável `ANTHROPIC_API_KEY` na Vercel). Modelo padrão configurável por `ANTHROPIC_MODEL`.

## Consequências

- Sem a chave da API, a leitura e a minuta retornam erro explicando a configuração; o restante do sistema funciona.
- O custo por edital é uma chamada ao modelo na leitura e uma por minuta.
