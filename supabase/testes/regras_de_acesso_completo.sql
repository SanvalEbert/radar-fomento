-- Teste das regras de acesso (RLS) de todas as tabelas, por perfil. Roda dentro de uma transação desfeita no fim.
-- Esperado: anon e não membro veem 0 linhas em todas as tabelas; leitor vê tudo e não altera nada; editor altera.
begin;
insert into public.membros (email, papel) values ('leitor.teste@exemplo.br', 'leitor'), ('editor.teste@exemplo.br', 'editor');
create temp table r (perfil text, tabela text, visiveis bigint, alterou boolean);
grant all on r to anon, authenticated;

create or replace function pg_temp.contar(p text) returns void language plpgsql as $$
declare t text; n bigint; alterou boolean; linhas int;
begin
  foreach t in array array['membros','areas_competencia','pesquisadores','pesquisador_competencias','documentos','producoes','trechos','editais','edital_candidatos','minutas','fontes','oportunidades','coletas','alertas_enviados'] loop
    execute format('select count(*) from public.%I', t) into n;
    alterou := null;
    if t in ('fontes','oportunidades','pesquisadores','editais') then
      begin
        execute format('update public.%I set %I = %I where true', t, case t when 'fontes' then 'nome' when 'oportunidades' then 'titulo' when 'pesquisadores' then 'nome' else 'titulo' end, case t when 'fontes' then 'nome' when 'oportunidades' then 'titulo' when 'pesquisadores' then 'nome' else 'titulo' end);
        get diagnostics linhas = row_count;
        alterou := linhas > 0;
      exception when insufficient_privilege then alterou := false;
      end;
    end if;
    insert into r values (p, t, n, alterou);
  end loop;
end $$;
grant execute on function pg_temp.contar(text) to anon, authenticated;

set local role anon;
select pg_temp.contar('anon');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"estranho@exemplo.br","role":"authenticated"}', true);
select pg_temp.contar('nao_membro');
select set_config('request.jwt.claims', '{"email":"leitor.teste@exemplo.br","role":"authenticated"}', true);
select pg_temp.contar('leitor');
select set_config('request.jwt.claims', '{"email":"editor.teste@exemplo.br","role":"authenticated"}', true);
select pg_temp.contar('editor');
reset role;
select perfil, sum(visiveis) as linhas_visiveis, bool_or(alterou) as alterou_algo,
       string_agg(tabela || '=' || visiveis, ', ' order by tabela) filter (where visiveis > 0) as onde
from r group by perfil order by 1;
rollback;
