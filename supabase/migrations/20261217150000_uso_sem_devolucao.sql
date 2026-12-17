-- Uso: verificar antes, registrar só depois do sucesso. Elimina devolver_cota, que uma conta podia chamar direto
-- para reduzir o próprio contador. registrar_uso só aumenta o contador da própria conta (sem ganho em abusar).
drop function if exists public.consumir_cota(text);
drop function if exists public.devolver_cota(text);

create or replace function public.verificar_cota(p_tipo text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_mes text := to_char(now() at time zone 'America/Bahia', 'YYYY-MM'); v_usado integer; v_cota integer; v_admin boolean;
begin
  if auth.uid() is null then raise exception 'Sessão ausente.'; end if;
  if p_tipo not in ('leituras', 'minutas') then raise exception 'Tipo de uso inválido.'; end if;
  select admin, case p_tipo when 'leituras' then cota_leituras else cota_minutas end into v_admin, v_cota from public.perfis where id = auth.uid();
  if coalesce(v_admin, false) or v_cota is null then return; end if;
  select case p_tipo when 'leituras' then leituras else minutas end into v_usado from public.uso_mensal where dono_id = auth.uid() and mes = v_mes;
  if coalesce(v_usado, 0) >= v_cota then
    raise exception 'Limite mensal de % atingido (% por mês).', case p_tipo when 'leituras' then 'leituras de edital' else 'minutas' end, v_cota using errcode = 'P0001';
  end if;
end $$;

create or replace function public.registrar_uso(p_tipo text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_mes text := to_char(now() at time zone 'America/Bahia', 'YYYY-MM'); v_usado integer;
begin
  if auth.uid() is null then raise exception 'Sessão ausente.'; end if;
  if p_tipo not in ('leituras', 'minutas') then raise exception 'Tipo de uso inválido.'; end if;
  insert into public.uso_mensal (dono_id, mes) values (auth.uid(), v_mes) on conflict do nothing;
  execute format('update public.uso_mensal set %I = %I + 1 where dono_id = $1 and mes = $2 returning %I', p_tipo, p_tipo, p_tipo)
    into v_usado using auth.uid(), v_mes;
  return v_usado;
end $$;

revoke execute on function public.verificar_cota(text), public.registrar_uso(text) from public, anon;
grant execute on function public.verificar_cota(text), public.registrar_uso(text) to authenticated;

-- Função do gatilho de novas contas: ninguém precisa chamá-la pela API.
revoke execute on function public.criar_perfil() from public, anon, authenticated;
