-- Radar de Fomento · base de pesquisadores e competências
-- Fonte inicial: planilha "Base de Dados - Pesquisadores" (abas Perfis, Matriz Competências, Taxonomia)

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Quem pode usar o sistema. O acesso é por e-mail, com papel de leitura ou edição.
create table public.membros (
  email text primary key check (email = lower(email)),
  nome text,
  papel text not null default 'leitor' check (papel in ('leitor', 'editor')),
  created_at timestamptz not null default now()
);

create or replace function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.papel from public.membros m
  where m.email = lower(coalesce((auth.jwt() ->> 'email'), ''))
$$;

-- Taxonomia de competências (aba Taxonomia)
create table public.areas_competencia (
  id smallint generated always as identity primary key,
  nome text not null unique,
  escopo text,
  termos_busca text[] not null default '{}',
  observacao_matching text,
  ordem smallint not null default 0
);

-- Perfis (aba Perfis)
create table public.pesquisadores (
  id uuid primary key default gen_random_uuid(),
  codigo_planilha integer unique,
  nome text not null,
  nome_normalizado text not null,
  instituicao text,
  email text unique check (email is null or email = lower(email)),
  formacao text,
  areas_principais text,
  subcompetencias text,
  metodos_tecnologias text,
  dominios_aplicacao text,
  evidencias text,
  potencial_lideranca text check (potencial_lideranca in ('Alto', 'Médio', 'Emergente', 'Indefinido')),
  complementaridades text,
  confianca_perfil text check (confianca_perfil in ('Alta', 'Média', 'Baixa')),
  orcid text unique,
  lattes_id text unique check (lattes_id is null or lattes_id ~ '^[0-9]{16}$'),
  lattes_url text,
  fontes_adicionais text[] not null default '{}',
  observacoes text,
  resumo_lattes text,
  lattes_atualizado_em date,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pesquisadores_nome_trgm on public.pesquisadores using gin (nome_normalizado extensions.gin_trgm_ops);

-- Matriz de competências (aba Matriz Competências): escala 0 a 3
-- score: valor validado (planilha ou edição manual). score_sugerido: calculado a partir do Lattes, nunca sobrescreve o validado.
create table public.pesquisador_competencias (
  pesquisador_id uuid not null references public.pesquisadores (id) on delete cascade,
  area_id smallint not null references public.areas_competencia (id) on delete cascade,
  score smallint check (score between 0 and 3),
  origem text not null default 'planilha' check (origem in ('planilha', 'manual', 'lattes')),
  score_sugerido smallint check (score_sugerido between 0 and 3),
  evidencias_sugeridas text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (pesquisador_id, area_id)
);
create index pesquisador_competencias_area on public.pesquisador_competencias (area_id, score desc);

-- Cada arquivo carregado (Lattes, PDF, DOCX, planilha). O hash impede importar o mesmo arquivo duas vezes.
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  pesquisador_id uuid references public.pesquisadores (id) on delete set null,
  tipo text not null check (tipo in ('lattes_xml', 'pdf', 'docx', 'planilha', 'texto')),
  nome_arquivo text not null,
  storage_path text,
  sha256 text not null unique,
  tamanho_bytes integer,
  status text not null default 'recebido' check (status in ('recebido', 'processado', 'erro', 'revisao')),
  mensagem text,
  registros_criados integer not null default 0,
  registros_atualizados integer not null default 0,
  enviado_por text,
  created_at timestamptz not null default now()
);
create index documentos_pesquisador on public.documentos (pesquisador_id);

-- Produção extraída do Lattes ou de documentos
create table public.producoes (
  id uuid primary key default gen_random_uuid(),
  pesquisador_id uuid not null references public.pesquisadores (id) on delete cascade,
  tipo text not null check (tipo in ('artigo', 'evento', 'livro', 'capitulo', 'orientacao', 'projeto', 'patente', 'software', 'outro')),
  titulo text not null,
  titulo_normalizado text not null,
  ano smallint,
  veiculo text,
  doi text,
  palavras_chave text[] not null default '{}',
  papel text,
  documento_id uuid references public.documentos (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (pesquisador_id, tipo, titulo_normalizado, ano)
);
create index producoes_pesquisador_ano on public.producoes (pesquisador_id, ano desc);

-- Trechos de texto para busca (texto completo agora; vetor preenchido na fase do match)
create table public.trechos (
  id uuid primary key default gen_random_uuid(),
  pesquisador_id uuid references public.pesquisadores (id) on delete cascade,
  documento_id uuid references public.documentos (id) on delete cascade,
  origem text not null,
  conteudo text not null,
  busca tsvector generated always as (to_tsvector('portuguese', conteudo)) stored,
  embedding extensions.vector(1024),
  created_at timestamptz not null default now()
);
create index trechos_busca on public.trechos using gin (busca);
create index trechos_pesquisador on public.trechos (pesquisador_id);

-- updated_at automático
create or replace function public.tocar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger pesquisadores_updated before update on public.pesquisadores
  for each row execute function public.tocar_updated_at();
create trigger competencias_updated before update on public.pesquisador_competencias
  for each row execute function public.tocar_updated_at();

-- Resumo por competência (equivale à aba Resumo, calculado ao vivo)
create view public.resumo_competencias
with (security_invoker = true) as
select a.id as area_id,
       a.nome,
       a.ordem,
       count(*) filter (where pc.score >= 2) as pesquisadores_score_2_ou_mais,
       count(*) filter (where pc.score = 3) as pesquisadores_score_3,
       round(avg(pc.score)::numeric, 2) as score_medio
from public.areas_competencia a
left join public.pesquisador_competencias pc on pc.area_id = a.id
group by a.id, a.nome, a.ordem;

-- Segurança: só membros leem; só editores escrevem
alter table public.membros enable row level security;
alter table public.areas_competencia enable row level security;
alter table public.pesquisadores enable row level security;
alter table public.pesquisador_competencias enable row level security;
alter table public.documentos enable row level security;
alter table public.producoes enable row level security;
alter table public.trechos enable row level security;

create policy membros_leem_a_si on public.membros for select to authenticated
  using (email = lower(coalesce((select auth.jwt() ->> 'email'), '')));

do $$
declare t text;
begin
  foreach t in array array['areas_competencia', 'pesquisadores', 'pesquisador_competencias', 'documentos', 'producoes', 'trechos']
  loop
    execute format('create policy %1$s_leitura on public.%1$s for select to authenticated using ((select public.papel_atual()) is not null)', t);
    execute format('create policy %1$s_insercao on public.%1$s for insert to authenticated with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_edicao on public.%1$s for update to authenticated using ((select public.papel_atual()) = ''editor'') with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_exclusao on public.%1$s for delete to authenticated using ((select public.papel_atual()) = ''editor'')', t);
  end loop;
end $$;

revoke execute on function public.papel_atual() from anon;

-- Arquivos originais ficam num bucket privado
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 20971520)
on conflict (id) do nothing;

create policy documentos_storage_leitura on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (select public.papel_atual()) is not null);
create policy documentos_storage_envio on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (select public.papel_atual()) = 'editor');
