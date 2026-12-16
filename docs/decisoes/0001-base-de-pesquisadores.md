# 0001 · Base de pesquisadores e importação

**Data:** 16/12/2026 · **Situação:** aceita

## Contexto

A fase 1 precisa de uma base de pesquisadores que comece pela planilha existente e cresça com currículos Lattes e outros documentos, sem duplicar registros e sem perder validações feitas por pessoas.

## Decisões

1. **Supabase (Postgres) com RLS.** Um único banco para dados estruturados, texto para busca e, na fase 2, vetores (`pgvector`, coluna `trechos.embedding` já criada). As regras de acesso ficam no banco, não só na aplicação.
2. **Duas notas por área.** `score` é a nota validada (planilha ou edição manual). `score_sugerido` vem da leitura do Lattes, com os títulos que a sustentam. A sugestão nunca sobrescreve a validação.
3. **Sugestão determinística.** A nota sugerida conta produções dos últimos 8 anos (e o resumo) que contêm termos da área, em português e nos termos da taxonomia. É reproduzível e testável; o modelo de linguagem entra na fase 2, para leitura de editais e justificativas.
4. **Identidade do pesquisador.** Ordem de preferência: identificador Lattes, ORCID, e-mail, nome completo normalizado. Nome que casa com mais de uma pessoa não é decidido automaticamente.
5. **Idempotência.** Hash SHA-256 por arquivo; produções com chave única (pesquisador, tipo, título normalizado, ano); perfis da planilha pelo código da linha.
6. **Sem chave de serviço na aplicação.** A importação roda com a sessão do editor; o banco decide o que ele pode gravar.

## Consequências

- Importar um Lattes não altera notas já validadas; um editor compara a nota sugerida com a validada na página do perfil.
- PDFs escaneados (imagem) não têm texto extraível e ficam em revisão.
