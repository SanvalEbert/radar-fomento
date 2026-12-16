-- Fase 3 · radar diário: fontes, oportunidades encontradas, registro das coletas e dos alertas enviados

create table public.fontes (
  id smallint generated always as identity primary key,
  nome text not null unique,
  agencia text not null,
  url text not null,
  ativa boolean not null default true,
  ultima_coleta timestamptz,
  ultimo_status text check (ultimo_status in ('ok', 'erro')),
  ultima_mensagem text,
  itens_ultima_coleta integer
);

create table public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  fonte_id smallint not null references public.fontes (id) on delete cascade,
  titulo text not null,
  url text not null unique,
  agencia text,
  prazo date,
  publicado_em date,
  resumo text,
  triagem numeric(4, 3) not null default 0 check (triagem between 0 and 1),
  -- áreas da taxonomia encontradas no título e no resumo: [{ area_id, termos }]
  areas_triagem jsonb not null default '[]',
  status text not null default 'nova' check (status in ('nova', 'selecionada', 'lida', 'descartada')),
  edital_id uuid references public.editais (id) on delete set null,
  mensagem text,
  primeira_coleta timestamptz not null default now(),
  ultima_coleta timestamptz not null default now()
);
create index oportunidades_lista on public.oportunidades (status, triagem desc, prazo);

create table public.coletas (
  id uuid primary key default gen_random_uuid(),
  origem text not null check (origem in ('agendada', 'manual')),
  iniciada_em timestamptz not null default now(),
  terminada_em timestamptz,
  novas integer not null default 0,
  atualizadas integer not null default 0,
  fontes_com_erro integer not null default 0,
  detalhes jsonb not null default '[]'
);

-- Evita mandar o mesmo alerta duas vezes (ex.: prazo:<edital>:7, resumo:2026-12-17)
create table public.alertas_enviados (
  chave text primary key,
  enviado_em timestamptz not null default now(),
  destinatarios text[] not null default '{}'
);

alter table public.fontes enable row level security;
alter table public.oportunidades enable row level security;
alter table public.coletas enable row level security;
alter table public.alertas_enviados enable row level security;

do $$
declare t text;
begin
  foreach t in array array['fontes', 'oportunidades', 'coletas', 'alertas_enviados']
  loop
    execute format('create policy %1$s_leitura on public.%1$s for select to authenticated using ((select public.papel_atual()) is not null)', t);
    execute format('create policy %1$s_insercao on public.%1$s for insert to authenticated with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_edicao on public.%1$s for update to authenticated using ((select public.papel_atual()) = ''editor'') with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_exclusao on public.%1$s for delete to authenticated using ((select public.papel_atual()) = ''editor'')', t);
  end loop;
end $$;

insert into public.fontes (nome, agencia, url) values
  ('CNPq · chamadas abertas', 'CNPq', 'https://www.gov.br/cnpq/pt-br/chamadas/abertas-para-submissao'),
  ('FAPESB · editais abertos', 'FAPESB', 'https://www.ba.gov.br/fapesb/editais/all/Abertos'),
  ('FINEP · chamadas públicas abertas', 'FINEP', 'http://www.finep.gov.br/chamadas-publicas?situacao=aberta'),
  ('CAPES · editais', 'CAPES', 'https://www.gov.br/capes/pt-br/assuntos/editais-e-resultados-capes'),
  ('EMBRAPII · chamadas', 'EMBRAPII', 'https://embrapii.org.br/')
on conflict (nome) do nothing;
