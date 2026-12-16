-- Verifica as regras de acesso (RLS). Rode no SQL Editor do Supabase: tudo acontece dentro de uma transação desfeita no fim.
-- Resultado esperado: anon 0 · não membro 0 · leitor 32 e não altera · editor 32 com papel "editor".
begin;
insert into public.membros (email, papel) values ('leitor.teste@exemplo.br', 'leitor');
create temp table r (cenario text, valor text);
grant all on r to anon, authenticated;
set local role anon;
insert into r select 'anon: pesquisadores visíveis', count(*)::text from public.pesquisadores;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"estranho@exemplo.br","role":"authenticated"}', true);
insert into r select 'não membro: pesquisadores visíveis', count(*)::text from public.pesquisadores;
select set_config('request.jwt.claims', '{"email":"leitor.teste@exemplo.br","role":"authenticated"}', true);
insert into r select 'leitor: pesquisadores visíveis', count(*)::text from public.pesquisadores;
update public.pesquisadores set observacoes = 'x' where codigo_planilha = 1;
insert into r select 'leitor: conseguiu alterar?', (select (observacoes = 'x')::text from public.pesquisadores where codigo_planilha = 1);
select set_config('request.jwt.claims', '{"email":"sanval.santos@fieb.org.br","role":"authenticated"}', true);
insert into r select 'editor: papel', public.papel_atual();
reset role;
select * from r;
rollback;
