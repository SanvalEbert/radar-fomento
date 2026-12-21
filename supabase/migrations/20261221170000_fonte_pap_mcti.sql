-- Fonte complementar: PAP — Plataforma de Apoio ao Pesquisador (MCTI).
alter table public.fontes drop constraint if exists fontes_tipo_check;
alter table public.fontes add constraint fontes_tipo_check check (tipo in ('pagina', 'ft_api', 'finep_api', 'sitemap', 'pap_api'));

insert into public.fontes (nome, agencia, url, tipo, ativa, observacao)
select 'PAP/MCTI · editais compilados', 'Demais FAPs', 'https://pap.mcti.gov.br/', 'pap_api', true,
       'Fonte complementar. Traz chamadas de agências e FAPs reunidas pela Plataforma de Apoio ao Pesquisador do MCTI; as que outra fonte do radar já trouxe são ignoradas. O link gravado é o do edital na agência.'
where not exists (select 1 from public.fontes where tipo = 'pap_api');
