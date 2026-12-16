-- Fontes priorizadas pela coordenação: EMBRAPII, FAPESB, CNPq, CAPES, FINEP, FAPESP, demais FAPs, MCTI, ANR, ERC e Horizon Europe.
-- tipo 'pagina': página de listagem lida pelo coletor; 'ft_api': busca pública do portal Funding & Tenders da Comissão Europeia.

alter table public.fontes add column tipo text not null default 'pagina' check (tipo in ('pagina', 'ft_api'));
alter table public.fontes add column parametros jsonb not null default '{}';
alter table public.fontes add column observacao text;

update public.fontes set url = 'https://embrapii.org.br/chamadas-publicas/' where agencia = 'EMBRAPII';

insert into public.fontes (nome, agencia, url, tipo, parametros, ativa, observacao) values
  ('FAPESP · chamadas de propostas', 'FAPESP', 'https://fapesp.br/chamadas', 'pagina', '{}', true, null),
  ('CONFAP · editais das FAPs', 'Demais FAPs', 'https://confap.org.br/pt/editais', 'pagina', '{}', true, 'Reúne chamadas conjuntas das fundações estaduais.'),
  ('MCTI · chamadas', 'MCTI', 'https://www.gov.br/mcti/pt-br', 'pagina', '{}', false, 'Chamadas do MCTI saem como MCTI/CNPq e MCTI/FINEP, já cobertas. Ativar quando houver página de listagem confirmada.'),
  ('ANR · appels en cours', 'ANR', 'https://anr.fr/fr/appels/', 'pagina', '{}', true, null),
  ('ERC · chamadas abertas', 'ERC', 'https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/calls-for-proposals', 'ft_api', '{"prefixo": "ERC-"}', true, null),
  ('Horizon Europe · chamadas abertas', 'Horizon Europe', 'https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/calls-for-proposals', 'ft_api', '{"excluir_prefixo": "ERC-"}', true, null)
on conflict (nome) do nothing;
