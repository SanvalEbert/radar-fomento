-- Regras de composição da equipe lidas do edital e dos anexos (tamanho, estudantes, empresas, parcerias).
alter table public.editais add column regras_equipe jsonb;
alter table public.editais add column regras_equipe_em timestamptz;
