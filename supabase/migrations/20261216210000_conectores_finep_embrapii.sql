-- FINEP e EMBRAPII passam a usar conectores próprios (o índice de chamadas das duas é montado por JavaScript).
alter table public.fontes drop constraint fontes_tipo_check;
alter table public.fontes add constraint fontes_tipo_check check (tipo in ('pagina', 'ft_api', 'finep_api', 'sitemap'));

update public.fontes set tipo = 'finep_api', url = 'https://www.finep.gov.br/oportunidades',
  observacao = 'Dados públicos de chamadas da FINEP (situação "aberta").'
where agencia = 'FINEP';

update public.fontes set tipo = 'sitemap', url = 'https://embrapii.org.br/chamadas-publicas/',
  parametros = '{"sitemap": "https://embrapii.org.br/chamadas_publicas-sitemap.xml", "prefixo": "https://embrapii.org.br/chamadas-publicas/", "dias": 150, "maximo": 15}',
  observacao = 'Lê as chamadas recentes pelo sitemap do site.'
where agencia = 'EMBRAPII';
