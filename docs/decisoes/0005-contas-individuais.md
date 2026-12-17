# 0005 · Contas individuais e radar pessoal

**Situação:** aceita (17/12/2026)

## Contexto
A aplicação tende a ser pública: cada pessoa cria a própria conta (Google ou e-mail e senha) e constrói a própria história de uso. O que cada uma faz é privado. Colaboração entre contas fica para depois.

## Decisão
- **Acesso:** login com Google, ou cadastro com e-mail e senha (com confirmação por e-mail e recuperação de senha). Não há mais lista de membros. O primeiro acesso leva a "Meu perfil e radar".
- **Comum a todos:** o catálogo de fontes, as chamadas coletadas (`oportunidades`), o histórico de coletas e a taxonomia de áreas. A coleta é única, feita pela rotina diária (chave de serviço) ou pelo administrador.
- **Privado de cada conta** (`dono_id` com regra de acesso `dono_id = auth.uid()`): pesquisadores, competências, produções, trechos, documentos, editais lidos, candidatos, minutas e a situação de cada chamada no radar (`oportunidade_usuario`: nova, selecionada, lida, descartada).
- **Radar pessoal:** a view `minhas_oportunidades` junta a chamada comum com a situação da conta e calcula a triagem pela base da própria conta. Fontes desmarcadas no perfil (`perfis.fontes_desligadas`) saem do radar e dos avisos daquela conta.
- **Arquivos:** cada conta grava em `documentos/<id da conta>/...` e só lê a própria pasta.
- **Uso:** `uso_mensal` conta leituras de edital e minutas por conta. Sem limite por enquanto (cotas nulas). `verificar_cota` roda antes (bloqueia só se a conta tiver cota) e `registrar_uso` só depois do sucesso; não existe função de devolução que uma conta pudesse usar para reduzir o próprio contador.
- **Administrador:** `perfis.admin` (conta institucional). Pode rodar a varredura manual e alterar o catálogo comum. Ninguém altera o próprio campo `admin` ou as cotas.
- **Avisos:** um e-mail por conta, só com os prazos dos editais dela e as chamadas novas das fontes que ela segue, com triagem pela base dela.
- **Migração:** os dados existentes ficaram com a conta institucional.
- **Triagem sem base:** uma conta sem pesquisadores vê como relevantes (≥ 0,50) as chamadas com termo composto de alguma área, como "aderência possível"; com a base carregada, a nota passa a refletir a cobertura real.

## Consequências
- Duas pessoas que leem o mesmo edital pagam a leitura duas vezes (privacidade acima de reaproveitamento). Um cache compartilhado por hash do arquivo pode ser avaliado depois.
- Colaboração futura: tabela de espaços compartilhados com membros e papéis, trocando `dono_id = auth.uid()` por "pertence a um espaço do qual sou membro".
- O custo da API cresce com o número de contas; acompanhar `uso_mensal`.
