-- Ajustes apontados pelo analisador do Supabase: índices nas chaves estrangeiras e política de membros avaliada uma vez por consulta.
create index if not exists editais_documento on public.editais (documento_id);
create index if not exists edital_candidatos_pesquisador on public.edital_candidatos (pesquisador_id);
create index if not exists minutas_projeto_documento on public.minutas (projeto_documento_id);
create index if not exists oportunidades_edital on public.oportunidades (edital_id);
create index if not exists oportunidades_fonte on public.oportunidades (fonte_id);
create index if not exists producoes_documento on public.producoes (documento_id);
create index if not exists trechos_documento on public.trechos (documento_id);

drop policy if exists membros_leem_a_si on public.membros;
create policy membros_leem_a_si on public.membros for select to authenticated
  using (email = (select lower(coalesce(auth.jwt() ->> 'email', ''))));
