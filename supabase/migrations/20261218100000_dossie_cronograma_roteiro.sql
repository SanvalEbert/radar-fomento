-- Dossiê do edital: prazo confirmado, plano interno (tarefas), anexos e minuta-roteiro.

-- Prazo de submissão confirmado por uma pessoa (o cronograma interno só é gerado a partir dele).
alter table public.editais add column prazo_confirmado date;

-- Tarefas do plano interno, de trás para frente a partir do prazo confirmado.
create table public.edital_tarefas (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  edital_id uuid not null references public.editais(id) on delete cascade,
  ordem integer not null default 0,
  titulo text not null,
  descricao text,
  responsavel text,
  data date not null,
  concluida boolean not null default false,
  criado_em timestamptz not null default now()
);
create index edital_tarefas_edital on public.edital_tarefas (edital_id, data);
create index edital_tarefas_dono on public.edital_tarefas (dono_id);
alter table public.edital_tarefas enable row level security;
create policy edital_tarefas_do_dono on public.edital_tarefas for all to authenticated
  using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()));

-- Anexos do edital (formulários, modelos, planilhas de orçamento, declarações).
alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check
  check (tipo in ('lattes_xml', 'pdf', 'docx', 'planilha', 'texto', 'edital', 'projeto', 'anexo'));

create table public.edital_anexos (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  edital_id uuid not null references public.editais(id) on delete cascade,
  documento_id uuid not null references public.documentos(id) on delete cascade,
  nome text not null,
  origem_url text,
  criado_em timestamptz not null default now(),
  unique (edital_id, documento_id)
);
create index edital_anexos_dono on public.edital_anexos (dono_id);
create index edital_anexos_documento on public.edital_anexos (documento_id);
alter table public.edital_anexos enable row level security;
create policy edital_anexos_do_dono on public.edital_anexos for all to authenticated
  using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()));

-- Minuta-roteiro: orienta o grupo sem exigir um projeto pronto; conteúdo completo em jsonb.
alter table public.minutas add column tipo text not null default 'adequacao' check (tipo in ('adequacao', 'roteiro'));
alter table public.minutas add column conteudo jsonb;
alter table public.minutas add column ideia text;
