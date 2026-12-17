-- Isolamento entre contas (rodar depois da migração contas_individuais, dentro de begin/rollback).
create temp table r (caso text, valor text);
grant all on r to authenticated, anon;
-- A = conta institucional (dona dos dados atuais, admin); B = conta Gmail (vazia, comum).
select set_config('teste.a', (select id::text from auth.users where email = 'sanval.santos@fieb.org.br'), true);
select set_config('teste.b', (select id::text from auth.users where email = 'sanvalebert@gmail.com'), true);

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('teste.a'), 'role', 'authenticated')::text, true);
insert into r select 'A vê pesquisadores', count(*)::text from public.pesquisadores;
insert into r select 'A vê editais', count(*)::text from public.editais;
insert into r select 'A vê oportunidades (radar)', count(*)::text from public.minhas_oportunidades;
insert into r select 'A: chamadas lidas no seu radar', count(*)::text from public.minhas_oportunidades where status = 'lida';
insert into r select 'A: triagem alta (>= 0,5)', count(*)::text from public.minhas_oportunidades where triagem >= 0.5;
insert into r select 'A é admin', public.e_admin()::text;

select set_config('request.jwt.claims', json_build_object('sub', current_setting('teste.b'), 'role', 'authenticated')::text, true);
insert into r select 'B vê pesquisadores', count(*)::text from public.pesquisadores;
insert into r select 'B vê editais', count(*)::text from public.editais;
insert into r select 'B vê candidatos', count(*)::text from public.edital_candidatos;
insert into r select 'B vê documentos', count(*)::text from public.documentos;
insert into r select 'B vê oportunidades (radar comum)', count(*)::text from public.minhas_oportunidades;
insert into r select 'B: chamadas lidas no seu radar', count(*)::text from public.minhas_oportunidades where status = 'lida';
insert into r select 'B: triagem alta sem base própria', count(*)::text from public.minhas_oportunidades where triagem >= 0.5;
insert into r select 'B é admin', public.e_admin()::text;
-- B tenta alterar dados de A e do catálogo comum
with u as (update public.pesquisadores set nome = nome || ' x' returning 1) insert into r select 'B alterou pesquisadores de A', count(*)::text from u;
with u as (update public.fontes set nome = nome returning 1) insert into r select 'B alterou fontes', count(*)::text from u;
-- B cria o próprio pesquisador e descarta uma chamada no próprio radar
insert into public.pesquisadores (nome, nome_normalizado) values ('Pesquisadora de B', 'pesquisadora de b');
insert into public.oportunidade_usuario (oportunidade_id, status) select id, 'descartada' from public.oportunidades limit 1;
insert into r select 'B vê o próprio pesquisador', count(*)::text from public.pesquisadores;
insert into r select 'B: descartadas no seu radar', count(*)::text from public.minhas_oportunidades where status = 'descartada';
-- B tenta se promover a admin
do $$ begin
  begin update public.perfis set admin = true where id = auth.uid(); insert into r values ('B virou admin', 'sim');
  exception when insufficient_privilege then insert into r values ('B virou admin', 'não (recusado)'); end;
end $$;
-- Uso: sem cota definida, só conta (20 leituras passam e ficam registradas)
do $$ declare i int; begin
  for i in 1..20 loop perform public.consumir_cota('leituras'); end loop;
  insert into r select 'B: leituras contadas sem bloqueio', leituras::text from public.uso_mensal where dono_id = auth.uid();
end $$;

select set_config('request.jwt.claims', json_build_object('sub', current_setting('teste.a'), 'role', 'authenticated')::text, true);
insert into r select 'A vê o pesquisador de B', count(*)::text from public.pesquisadores where nome = 'Pesquisadora de B';
insert into r select 'A: descartadas no seu radar (não afetado por B)', count(*)::text from public.minhas_oportunidades where status = 'descartada';
reset role;
set local role anon;
do $$ begin
  begin perform count(*) from public.minhas_oportunidades; insert into r values ('anônimo lê o radar', 'sim');
  exception when insufficient_privilege then insert into r values ('anônimo lê o radar', 'não (recusado)'); end;
end $$;
reset role;
select * from r;
