# 0007 · Base de pesquisadores compartilhada e trabalho com vários editais

## Base compartilhada
- O dono da base autoriza outras contas pelo e-mail (Meu perfil e radar → Base de pesquisadores compartilhada).
- A conta autorizada consulta pesquisadores, competências e produções do dono (match, time sugerido, triagem do radar); não altera nem importa dados nessa base (RLS: leitura por `pode_ler_base(dono_id)`, escrita só do dono).
- Documentos (Lattes, planilhas), editais, match, minutas e cronogramas continuam privados de cada conta.
- A importação deduplica só contra a base da própria conta.

## Vários editais
- A barra da jornada tem um seletor: um edital em trabalho, ou "Todos os editais".
- Na visão de todos: time sugerido de cada edital (marca quem aparece em mais de um), minutas com download e agenda unificada (datas dos editais e tarefas abertas), com .ics de tudo em `/api/agenda`.
