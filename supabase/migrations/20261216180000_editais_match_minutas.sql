-- Fase 2 · editais, candidatos (match) e minutas de submissão

create table public.editais (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid references public.documentos (id) on delete set null,
  titulo text not null,
  numero text,
  agencia text,
  plataforma_submissao text,
  url_fonte text,
  objetivo text,
  resumo text,
  linhas_tematicas text[] not null default '{}',
  palavras_chave text[] not null default '{}',
  -- requisitos de elegibilidade: [{ descricao, tipo: titulacao|vinculo|lattes|outro, obrigatorio, valor }]
  elegibilidade jsonb not null default '[]',
  -- [{ descricao, valor_min, valor_max, moeda }]
  valores jsonb not null default '[]',
  vigencia_meses smallint,
  itens_financiaveis text[] not null default '{}',
  documentos_exigidos text[] not null default '{}',
  criterios_avaliacao jsonb not null default '[]',
  -- seções do formulário de submissão: [{ nome, limite_caracteres, orientacao }]
  secoes_formulario jsonb not null default '[]',
  -- marcos: [{ nome, data, tipo: publicacao|submissao|resultado_preliminar|recurso|resultado_final|contratacao|outro }]
  cronograma jsonb not null default '[]',
  -- áreas da taxonomia com peso 1 a 3: [{ area_id, peso, motivo }]
  areas_relacionadas jsonb not null default '[]',
  prazo_submissao date,
  status text not null default 'em_analise' check (status in ('em_analise', 'minuta_em_preparo', 'submetido', 'descartado', 'encerrado')),
  modelo_leitura text,
  lido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index editais_prazo on public.editais (prazo_submissao);

create table public.edital_candidatos (
  edital_id uuid not null references public.editais (id) on delete cascade,
  pesquisador_id uuid not null references public.pesquisadores (id) on delete cascade,
  aderencia numeric(4, 3) not null check (aderencia between 0 and 1),
  elegivel boolean not null,
  pendencias text[] not null default '{}',
  papel_sugerido text check (papel_sugerido in ('coordenacao', 'equipe', 'colaboracao')),
  justificativa text[] not null default '{}',
  detalhes jsonb not null default '{}',
  avaliacao_humana text check (avaliacao_humana in ('correta', 'incorreta')),
  calculado_em timestamptz not null default now(),
  primary key (edital_id, pesquisador_id)
);
create index edital_candidatos_ordem on public.edital_candidatos (edital_id, aderencia desc);

create table public.minutas (
  id uuid primary key default gen_random_uuid(),
  edital_id uuid not null references public.editais (id) on delete cascade,
  projeto_documento_id uuid references public.documentos (id) on delete set null,
  titulo_projeto text,
  -- [{ secao, o_que_o_edital_pede, o_que_o_projeto_tem, ajuste_sugerido, texto_proposto, situacao: pronta|ajustar|falta_conteudo, limite_caracteres }]
  secoes jsonb not null default '[]',
  alertas text[] not null default '{}',
  modelo text,
  created_at timestamptz not null default now()
);
create index minutas_edital on public.minutas (edital_id, created_at desc);

create trigger editais_updated before update on public.editais
  for each row execute function public.tocar_updated_at();

alter table public.editais enable row level security;
alter table public.edital_candidatos enable row level security;
alter table public.minutas enable row level security;

do $$
declare t text;
begin
  foreach t in array array['editais', 'edital_candidatos', 'minutas']
  loop
    execute format('create policy %1$s_leitura on public.%1$s for select to authenticated using ((select public.papel_atual()) is not null)', t);
    execute format('create policy %1$s_insercao on public.%1$s for insert to authenticated with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_edicao on public.%1$s for update to authenticated using ((select public.papel_atual()) = ''editor'') with check ((select public.papel_atual()) = ''editor'')', t);
    execute format('create policy %1$s_exclusao on public.%1$s for delete to authenticated using ((select public.papel_atual()) = ''editor'')', t);
  end loop;
end $$;

-- documentos agora também guardam editais e projetos
alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check
  check (tipo in ('lattes_xml', 'pdf', 'docx', 'planilha', 'texto', 'edital', 'projeto'));
