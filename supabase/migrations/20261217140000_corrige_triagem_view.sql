-- Correção: em PostgreSQL, LEAST(1, NULL) = 1 (NULL é ignorado). Chamadas sem área encontrada (agregação vazia)
-- recebiam triagem 1 em vez de 0. Agora agregação vazia dá 0. Também retira o acesso anônimo à view.
create or replace view public.minhas_oportunidades with (security_invoker = on) as
with cobertura as (
  select pc.area_id, count(distinct pc.pesquisador_id) as n
  from public.pesquisador_competencias pc where pc.score >= 2 group by pc.area_id
), maximo as (select greatest(1, coalesce(max(n), 0)) as m from cobertura)
select o.*,
  coalesce(ou.status, 'nova') as status,
  ou.edital_id,
  ou.mensagem,
  coalesce((
    select case when count(*) = 0 then 0
           else least(1, max(f.forca * (0.5 + 0.5 * coalesce(c.n, 0)::numeric / mx.m)) + least(0.2, 0.1 * (count(*) - 1))) end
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
revoke all on public.minhas_oportunidades from anon, public;
grant select on public.minhas_oportunidades to authenticated;
