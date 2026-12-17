-- Contas individuais: cada pessoa tem o próprio espaço (base de pesquisadores, editais, match, minutas)
-- e o próprio radar (fontes seguidas, chamadas descartadas ou escolhidas, triagem pela própria base).
-- A coleta das chamadas continua única e compartilhada (dados públicos), mantida pela rotina diária e pelo administrador.
-- Ver docs/decisoes/0005-contas-individuais.md.

-- 1. Perfil de cada conta ------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nome text,
  instituicao text,
  admin boolean not null default false,
  -- Cotas nulas = sem limite (decisão atual: acesso aberto, só contar o uso). Preencher para limitar uma conta.
  cota_leituras integer check (cota_leituras >= 0),
  cota_minutas integer check (cota_minutas >= 0),
  fontes_desligadas smallint[] not null default '{}',
  primeiro_acesso_concluido boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.perfis enable row level security;
create policy perfis_le_o_proprio on public.perfis for select to authenticated using (id = (select auth.uid()));
create policy perfis_edita_o_proprio on public.perfis for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- A pessoa só altera os campos dela; administrador e cotas não são editáveis pela própria conta.
revoke update on public.perfis from authenticated;
grant update (nome, instituicao, fontes_desligadas, primeiro_acesso_concluido) on public.perfis to authenticated;

create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.admin from public.perfis p where p.id = auth.uid()), false);
$$;
revoke execute on function public.e_admin() from public, anon;
grant execute on function public.e_admin() to authenticated;

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, email, nome)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger perfil_da_nova_conta after insert on auth.users for each row execute function public.criar_perfil();

insert into public.perfis (id, email, nome, admin, primeiro_acesso_concluido)
select u.id, lower(u.email), m.nome, lower(u.email) = 'sanval.santos@fieb.org.br', true
from auth.users u left join public.membros m on m.email = lower(u.email)
on conflict (id) do nothing;

-- 2. Dono em todas as tabelas privadas; os dados atuais ficam com a conta institucional ---------------
do $$
declare t text; dono uuid := (select id from auth.users where lower(email) = 'sanval.santos@fieb.org.br');
begin
  foreach t in array array['pesquisadores','pesquisador_competencias','documentos','producoes','trechos','editais','edital_candidatos','minutas'] loop
    execute format('alter table public.%I add column dono_id uuid references auth.users(id) on delete cascade default auth.uid()', t);
    execute format('update public.%I set dono_id = %L', t, dono);
    execute format('alter table public.%I alter column dono_id set not null', t);
    execute format('create index %I on public.%I (dono_id)', t || '_dono', t);
  end loop;
end $$;

-- Identificadores únicos passam a ser únicos por conta (duas pessoas podem cadastrar o mesmo pesquisador).
alter table public.pesquisadores drop constraint pesquisadores_codigo_planilha_key, drop constraint pesquisadores_orcid_key,
  drop constraint pesquisadores_lattes_id_key, drop constraint pesquisadores_email_key;
alter table public.pesquisadores add constraint pesquisadores_dono_codigo unique (dono_id, codigo_planilha),
  add constraint pesquisadores_dono_orcid unique (dono_id, orcid), add constraint pesquisadores_dono_lattes unique (dono_id, lattes_id),
  add constraint pesquisadores_dono_email unique (dono_id, email);
alter table public.documentos drop constraint documentos_sha256_key;
alter table public.documentos add constraint documentos_dono_sha256 unique (dono_id, sha256);

-- 3. Situação de cada chamada no radar de cada pessoa ------------------------------------------------
create table public.oportunidade_usuario (
  dono_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  oportunidade_id uuid not null references public.oportunidades(id) on delete cascade,
  status text not null default 'nova' check (status in ('nova', 'selecionada', 'lida', 'descartada')),
  edital_id uuid references public.editais(id) on delete set null,
  mensagem text,
  atualizado_em timestamptz not null default now(),
  primary key (dono_id, oportunidade_id)
);
create index oportunidade_usuario_edital on public.oportunidade_usuario (edital_id);
create index oportunidade_usuario_oportunidade on public.oportunidade_usuario (oportunidade_id);

insert into public.oportunidade_usuario (dono_id, oportunidade_id, status, edital_id, mensagem)
select (select id from auth.users where lower(email) = 'sanval.santos@fieb.org.br'), o.id, o.status, o.edital_id, o.mensagem
from public.oportunidades o
where o.status <> 'nova' or o.edital_id is not null or o.mensagem is not null;

alter table public.oportunidades drop column status, drop column edital_id, drop column mensagem, drop column triagem;

-- 4. Uso mensal (acompanhamento do custo da API; bloqueia só se a conta tiver cota definida) -------------
create table public.uso_mensal (
  dono_id uuid not null references auth.users(id) on delete cascade,
  mes text not null,
  leituras integer not null default 0,
  minutas integer not null default 0,
  primary key (dono_id, mes)
);

create or replace function public.consumir_cota(p_tipo text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_mes text := to_char(now() at time zone 'America/Bahia', 'YYYY-MM'); v_usado integer; v_cota integer; v_admin boolean;
begin
  if auth.uid() is null then raise exception 'Sessão ausente.'; end if;
  if p_tipo not in ('leituras', 'minutas') then raise exception 'Tipo de cota inválido.'; end if;
  select admin, case p_tipo when 'leituras' then cota_leituras else cota_minutas end into v_admin, v_cota from public.perfis where id = auth.uid();
  insert into public.uso_mensal (dono_id, mes) values (auth.uid(), v_mes) on conflict do nothing;
  execute format('update public.uso_mensal set %I = %I + 1 where dono_id = $1 and mes = $2 returning %I', p_tipo, p_tipo, p_tipo)
    into v_usado using auth.uid(), v_mes;
  if not coalesce(v_admin, false) and v_cota is not null and v_usado > v_cota then
    raise exception 'Limite mensal de % atingido (% por mês).', case p_tipo when 'leituras' then 'leituras de edital' else 'minutas' end, v_cota
      using errcode = 'P0001';
  end if;
  return v_usado;
end $$;

create or replace function public.devolver_cota(p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_mes text := to_char(now() at time zone 'America/Bahia', 'YYYY-MM');
begin
  if p_tipo not in ('leituras', 'minutas') then raise exception 'Tipo de cota inválido.'; end if;
  execute format('update public.uso_mensal set %I = greatest(%I - 1, 0) where dono_id = $1 and mes = $2', p_tipo, p_tipo) using auth.uid(), v_mes;
end $$;
revoke execute on function public.consumir_cota(text), public.devolver_cota(text) from public, anon;
grant execute on function public.consumir_cota(text), public.devolver_cota(text) to authenticated;

-- 5. Regras de acesso --------------------------------------------------------------------------------
do $$
declare t text; p record;
begin
  foreach t in array array['pesquisadores','pesquisador_competencias','documentos','producoes','trechos','editais','edital_candidatos','minutas',
                           'fontes','oportunidades','coletas','areas_competencia','alertas_enviados'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
  -- Privadas: cada conta só vê e altera o que é dela.
  foreach t in array array['pesquisadores','pesquisador_competencias','documentos','producoes','trechos','editais','edital_candidatos','minutas','oportunidade_usuario'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()))', t || '_do_dono', t);
  end loop;
  -- Compartilhadas: todos leem; só o administrador altera (a rotina diária usa a chave de serviço).
  foreach t in array array['fontes','oportunidades','coletas','areas_competencia'] loop
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_leitura', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.e_admin()))', t || '_insercao_admin', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()))', t || '_edicao_admin', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.e_admin()))', t || '_exclusao_admin', t);
  end loop;
end $$;

alter table public.uso_mensal enable row level security;
create policy uso_mensal_le_o_proprio on public.uso_mensal for select to authenticated using (dono_id = (select auth.uid()));

alter table public.alertas_enviados add column dono_id uuid references auth.users(id) on delete cascade;
-- alertas_enviados: só a rotina agendada (chave de serviço) lê e grava; RLS ativa e sem política para contas.

-- 6. Radar de cada pessoa: situação própria e triagem pela própria base -------------------------------
-- Força dos termos: termo composto vale 2 pontos, palavra isolada 1; com 2 pontos a força é 1, senão 0,45
-- (mesma regra de src/lib/radar/triagem.ts).
create view public.minhas_oportunidades with (security_invoker = on) as
with cobertura as (
  select pc.area_id, count(distinct pc.pesquisador_id) as n
  from public.pesquisador_competencias pc where pc.score >= 2 group by pc.area_id
), maximo as (select greatest(1, coalesce(max(n), 0)) as m from cobertura)
select o.*,
  coalesce(ou.status, 'nova') as status,
  ou.edital_id,
  ou.mensagem,
  coalesce((
    select least(1, max(f.forca * (0.5 + 0.5 * coalesce(c.n, 0)::numeric / mx.m)) + least(0.2, 0.1 * greatest(count(*) - 1, 0)))
    from jsonb_array_elements(o.areas_triagem) a
    cross join lateral (
      select case when sum(case when t ~ '\s' then 2 else 1 end) >= 2 then 1.0 else 0.45 end as forca
      from jsonb_array_elements_text(a -> 'termos') t
    ) f
    left join cobertura c on c.area_id = (a ->> 'area_id')::integer
  ), 0)::numeric(4, 3) as triagem
from public.oportunidades o
cross join maximo mx
left join public.oportunidade_usuario ou on ou.oportunidade_id = o.id and ou.dono_id = (select auth.uid())
where o.fonte_id <> all (coalesce((select p.fontes_desligadas from public.perfis p where p.id = (select auth.uid())), '{}'));
grant select on public.minhas_oportunidades to authenticated;

-- 7. Arquivos: cada conta acessa só os próprios (novos arquivos ficam em <id da conta>/...) -------------
drop policy if exists documentos_storage_leitura on storage.objects;
drop policy if exists documentos_storage_envio on storage.objects;
drop policy if exists documentos_storage_substituicao on storage.objects;
create policy documentos_storage_leitura on storage.objects for select to authenticated using (
  bucket_id = 'documentos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.documentos d where d.storage_path = name and d.dono_id = (select auth.uid()))
  ));
create policy documentos_storage_envio on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy documentos_storage_substituicao on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 8. Fim do cadastro manual de membros -----------------------------------------------------------------
drop function if exists public.e_membro(text);
drop function if exists public.papel_atual();
drop table public.membros;
