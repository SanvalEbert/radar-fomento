-- Base de pesquisadores compartilhada: o dono autoriza contas (por e-mail) a consultar sua base
-- (pesquisadores, competências e produções) para match, time e triagem. Só o dono altera os dados.
create table public.bases_compartilhadas (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dono_email text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  convidado_email text not null check (convidado_email = lower(convidado_email) and convidado_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  criado_em timestamptz not null default now(),
  unique (dono_id, convidado_email)
);
alter table public.bases_compartilhadas enable row level security;
create policy bases_do_dono on public.bases_compartilhadas for all to authenticated
  using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()));
create policy bases_do_convidado on public.bases_compartilhadas for select to authenticated
  using (convidado_email = lower((select auth.jwt() ->> 'email')));
create index bases_compartilhadas_convidado on public.bases_compartilhadas (convidado_email);

create function public.pode_ler_base(p_dono uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_dono = (select auth.uid())
      or exists (select 1 from public.bases_compartilhadas b
                 where b.dono_id = p_dono and b.convidado_email = lower((select auth.jwt() ->> 'email')));
$$;
revoke all on function public.pode_ler_base(uuid) from public, anon;
grant execute on function public.pode_ler_base(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['pesquisadores', 'pesquisador_competencias', 'producoes'] loop
    execute format('drop policy %I on public.%I', t || '_do_dono', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.pode_ler_base(dono_id))', t || '_leitura', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (dono_id = (select auth.uid()))', t || '_inclusao', t);
    execute format('create policy %I on public.%I for update to authenticated using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()))', t || '_alteracao', t);
    execute format('create policy %I on public.%I for delete to authenticated using (dono_id = (select auth.uid()))', t || '_exclusao', t);
  end loop;
end $$;
