-- Permite reenviar um arquivo cuja importação falhou (substitui o objeto no bucket)
create policy documentos_storage_substituicao on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (select public.papel_atual()) = 'editor')
  with check (bucket_id = 'documentos' and (select public.papel_atual()) = 'editor');

-- A tela de entrada só envia o link de acesso para e-mails cadastrados como membros
create or replace function public.e_membro(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.membros where email = lower(trim(p_email)))
$$;

revoke execute on function public.e_membro(text) from public;
grant execute on function public.e_membro(text) to anon, authenticated;
