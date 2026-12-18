# Radar de Fomento

Sistema multiagente que conecta editais de fomento às competências de pesquisadores e orienta a submissão de propostas.

**Problema.** Ler editais, mapear quem tem as competências exigidas, adequar o projeto ao formulário e acompanhar prazos é um trabalho manual e repetitivo que leva dias.
**Pergunta de pesquisa.** Como reduzir o tempo e o esforço entre a publicação de um edital e a formação de uma proposta aderente, a partir das competências dos pesquisadores?

## Fases

| Fase | Entrega | Situação |
|---|---|---|
| 1 | Base de pesquisadores: banco, importação da planilha, de currículos Lattes e de documentos | no ar |
| 2 | Leitor de editais, minuta de submissão e match pesquisador × edital | no ar (requer ANTHROPIC_API_KEY) |
| 3 | Radar diário dos portais e alertas pelo cronograma | depois |

## O que já funciona (fase 1)

- **Base no Supabase** com 32 pesquisadores, 11 áreas de competência e a matriz de notas 0 a 3, carregadas da planilha *Base de Dados - Pesquisadores*.
- **Importação** pela tela `/importar` (somente editores):
  - **Lattes** (`.xml` ou `.zip` exportado da Plataforma Lattes): cria ou atualiza o pesquisador (pelo identificador Lattes, ORCID ou nome), grava formação, produções, projetos e orientações sem duplicar, e calcula uma **nota sugerida** por área com os títulos que a sustentam. A nota sugerida nunca substitui a nota validada.
  - **Planilha** (`.xlsx` no modelo da base, abas Perfis, Matriz Competências e Taxonomia): inclui novos perfis e atualiza os existentes. Notas editadas à mão (`origem = manual`) não são sobrescritas.
  - **PDF, Word e texto**: o texto é extraído e vinculado ao pesquisador (escolhido no envio ou identificado por Lattes, ORCID, e-mail ou nome completo). Se houver dúvida, o documento fica em revisão.
  - O mesmo arquivo não é importado duas vezes (controle por hash SHA-256).
- **Consulta** em `/pesquisadores`: busca, filtro por competência e confiança do perfil, cobertura por área e página de perfil com notas, produções e documentos.

## Fase 2: editais, match e minuta

- **Leitor de editais** (`/editais`): o editor envia o PDF; o modelo extrai objetivo, linhas temáticas, requisitos, valores, seções do formulário, cronograma e as áreas da taxonomia que o edital pede. A saída é validada por esquema.
- **Match**: aderência de 0 a 1 por pesquisador (70% notas nas áreas do edital, 30% termos no perfil e na produção recente), com justificativa, pendências de elegibilidade e papel sugerido. Cada indicação pode ser marcada como correta ou incorreta.
- **Minuta**: o editor envia o texto do projeto; o sistema compara com o edital seção por seção (o que pede, o que o projeto tem, ajuste e texto proposto) e confere limites de caracteres.
- **Cronograma e alertas**: marcos do edital com dias restantes; submissão fica urgente a 7 dias.

## Acesso e segurança

- Entrada por link enviado ao e-mail. Só e-mails cadastrados na tabela `membros` recebem o link.
- Papéis: `leitor` consulta; `editor` consulta e importa.
- Todas as tabelas têm RLS: visitantes e usuários que não são membros não leem nada. Arquivos originais ficam no bucket privado `documentos`.
- A verificação das regras está em `supabase/testes/regras_de_acesso.sql`.
- Os dados de pesquisadores são pessoais (LGPD). A planilha de origem não fica no repositório.

Para incluir alguém, rode no SQL Editor do Supabase:

```sql
insert into public.membros (email, nome, papel) values ('pessoa@senaicimatec.edu.br', 'Nome', 'leitor');
```

## Desenvolvimento

```bash
cp .env.example .env.local   # preencha a chave publicável do Supabase
npm install
npm run dev                  # http://localhost:3000
npm test                     # testes unitários
npm run typecheck
```

Estrutura:

```
src/lib/lattes/        leitura do XML do Lattes (zip, ISO-8859-1) e parser
src/lib/planilha/      leitura da planilha de pesquisadores
src/lib/competencias/  nota sugerida por área a partir da produção
src/lib/documentos/    extração de texto e identificação do pesquisador
src/lib/importacao/    gravação no banco (sem duplicar)
src/app/               telas e rota /api/importar
supabase/migrations/   esquema, regras de acesso e bucket
scripts/               carga inicial da planilha via SQL
tests/                 testes (dados fictícios)
```

Decisões de arquitetura em `docs/decisoes/`.


## Fase 3 · radar diário

- `/radar`: chamadas abertas coletadas nas fontes, com triagem pelas áreas da base, prazo e situação de cada fonte. “Ler edital” baixa o edital e passa pela fase 2 (leitura, match e minuta).
- Varredura automática todo dia às 6h (Salvador) pela Vercel Cron; editores também podem rodar à mão.
- Variáveis novas: `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` e, para e-mail, `RESEND_API_KEY` e `ALERTAS_REMETENTE`. Ver `docs/decisoes/0003-radar-diario.md`.

## Jornada de uso

O Radar Diário é a página inicial. A última consulta concluída, a base acumulada e a opção de limpar resultados permitem alternar a visualização sem excluir registros. A jornada conecta Radar → análise → pesquisadores candidatos → minuta → cronograma; veja `docs/decisoes/0004-jornada-ux.md`.


## Contas individuais

Cada pessoa entra com Google ou com e-mail e senha e tem o próprio espaço: base de pesquisadores, editais lidos, match e minutas são privados. As chamadas coletadas são comuns; cada conta escolhe as fontes que acompanha em "Meu perfil e radar". Ver `docs/decisoes/0005-contas-individuais.md`.

Para ativar o login com Google: criar um cliente OAuth no Google Cloud (tipo "Aplicativo da Web", URI de redirecionamento `https://xkjehebderqzffgvisix.supabase.co/auth/v1/callback`) e colar o ID e a chave secreta em Supabase → Authentication → Sign In / Providers → Google.
