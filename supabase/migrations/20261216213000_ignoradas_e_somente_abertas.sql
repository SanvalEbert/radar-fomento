-- Rastreabilidade: o que cada fonte deixou de fora na última varredura, e por quê.
alter table public.fontes add column if not exists ultimas_ignoradas jsonb not null default '[]';
-- Páginas que reúnem só chamadas abertas: o modelo não descarta sem prazo vencido explícito.
update public.fontes set parametros = parametros || '{"somente_abertas": true}' where agencia in ('CNPq', 'FAPESB');
