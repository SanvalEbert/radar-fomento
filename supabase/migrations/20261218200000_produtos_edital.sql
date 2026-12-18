-- Produtos que a pesquisa pode gerar a partir do edital (entregas exigidas, resultados esperados e desdobramentos).
alter table public.editais add column produtos jsonb;
alter table public.editais add column produtos_em timestamptz;
