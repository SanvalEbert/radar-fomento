-- papel_atual() é usada nas regras de acesso de usuários logados; visitantes não precisam dela.
-- e_membro() continua liberada para visitantes de propósito: a tela de entrada a consulta antes de enviar o link.
revoke execute on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;
