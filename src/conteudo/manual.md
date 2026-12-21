# Radar de Fomento: manual do usuário

## 1. Apresentação

O Radar de Fomento encontra chamadas de fomento abertas, lê o edital, indica quem da base de pesquisadores da conta pode compor a equipe e entrega um roteiro da proposta em Word, com cronograma e avisos de prazo. O endereço é [radar-fomento.vercel.app](https://radar-fomento.vercel.app).

**Para quem é:** coordenações de pesquisa, núcleos de inovação e pesquisadores que acompanham editais da FAPESB, CNPq, CAPES, FINEP, EMBRAPII, FAPESP, demais FAPs, ANR, ERC e Horizon Europe.

### A jornada em cinco etapas

A barra no topo de cada tela apresenta as cinco etapas, que podem ser percorridas em sequência ou acessadas de forma independente.

<div class="ajuda-jornada" role="img" aria-label="Cinco etapas levam da chamada aberta ao roteiro e ao cronograma da proposta">
<div class="ajuda-etapas"><div><b>01</b><strong>Radar diário</strong><span>chamadas abertas, triagem de 0 a 1</span></div><div><b>02</b><strong>Análise de editais</strong><span>resumo, requisitos e anexos</span></div><div><b>03</b><strong>Pesquisadores candidatos</strong><span>regras de equipe, time sugerido</span></div><div><b>04</b><strong>Minutas de submissão</strong><span>roteiro da proposta (Word)</span></div><div><b>05</b><strong>Cronograma e alertas</strong><span>plano interno, agenda .ics, e-mail diário</span></div></div>
<div class="ajuda-base">Base de pesquisadores (própria ou compartilhada): alimenta a triagem (01) e o time (03)</div>
</div>

A base de pesquisadores entra em duas etapas: na triagem do radar (01) e na montagem do time (03), que por sua vez alimenta o roteiro (04).

| Etapa | Ação do usuário | O que o sistema entrega |
| --- | --- | --- |
| 01 Radar diário | Consulta as chamadas abertas e escolhe quais ler | Lista de chamadas por agência, com prazo e triagem de aderência à base da conta |
| 02 Análise de editais | Lê o edital escolhido | Resumo, requisitos, valores, vigência, documentos e anexos |
| 03 Pesquisadores candidatos | Confere e ajusta o time | Regras de equipe do edital, time sugerido e lista de candidatos com aderência |
| 04 Minutas de submissão | Gera e baixa o roteiro | Documento Word com o que escrever em cada seção, quem escreve, documentos e orçamento |
| 05 Cronograma e alertas | Confirma o prazo e acompanha as tarefas | Datas do edital, plano interno com responsáveis, agenda .ics e avisos por e-mail |

### Como ler este manual

- As seções 2 e 3 tratam da configuração inicial da conta: acesso, perfil e base de pesquisadores.
- As seções 4 a 8 explicam cada etapa da jornada, na ordem da barra do topo.
- A seção 9 descreve a aplicação do sistema a um edital real, do início ao fim.
- A seção 10 reúne dúvidas comuns, problemas e o glossário.

Os nomes de botões e telas aparecem em **negrito**, como estão no sistema.

## 2. Primeiros passos

Cada usuário dispõe de conta e espaço de trabalho próprios. A configuração inicial compreende o acesso, o preenchimento do perfil e a escolha das fontes acompanhadas.

### Entrar na plataforma

1. Abrir [radar-fomento.vercel.app](https://radar-fomento.vercel.app).
2. Escolher uma das formas de acesso:
   - **Entrar com Google**: seleção da conta Google e confirmação, sem criação de senha.
   - **Criar conta**, na aba ao lado de **Entrar**: cadastro de nome, e-mail e senha. O sistema envia um e-mail de confirmação, cujo link ativa a conta.
3. No primeiro acesso, o sistema abre **Meu perfil e radar** com uma mensagem de boas-vindas.

<figure><img src="/manual/figura-01.jpg" alt="Tela de entrada do Radar de Fomento" loading="lazy"><figcaption>Figura 1 – Tela de entrada, com acesso pelo Google ou por e-mail e senha.</figcaption></figure>

Recuperação de senha: na tela de entrada, o link **Esqueci minha senha** envia ao e-mail informado um link para a definição de nova senha.

### Completar o perfil

No menu lateral, abrir **Meu perfil e radar**.

| Campo | Para que serve |
| --- | --- |
| Nome | Aparece no menu e identifica a conta |
| Instituição | Referência para as pendências de vínculo dos editais |
| Fontes de fomento | Agências exibidas no radar; as fontes desmarcadas deixam de aparecer na lista e nos avisos da conta |

<figure><img src="/manual/figura-02.jpg" alt="Seleção das fontes do radar no perfil" loading="lazy"><figcaption>Figura 2 – Fontes do radar em Meu perfil e radar. As fontes desmarcadas deixam de aparecer na lista e nos avisos da conta.</figcaption></figure>

As alterações são gravadas pelo botão **Salvar perfil e radar** e podem ser refeitas a qualquer momento.

Na mesma tela ficam o **Uso neste mês** (editais lidos, minutas geradas, pesquisadores na base) e a área de **Base de pesquisadores compartilhada**, explicada na seção 3.

### Escopo dos dados

| Restrito à conta | Comum a todas as contas |
| --- | --- |
| Base de pesquisadores, currículos e planilhas enviados | Coleta diária das chamadas nas fontes, que são públicas |
| Editais lidos, anexos e regras de equipe | Lista de fontes e áreas de competência |
| Candidatos, time sugerido e avaliações ✓/✗ |  |
| Minutas, prazo confirmado, tarefas e avisos |  |
| Chamadas marcadas como lidas ou descartadas |  |

A base de pesquisadores pode ser compartilhada com contas autorizadas pelo dono. As demais informações continuam privadas.

### Menu lateral

- **Pesquisadores e competências**: a base, com notas por área.
- **Importar Lattes e documentos**: envio de planilhas e currículos.
- **Meu perfil e radar**: dados da conta, fontes e compartilhamento.
- **Fontes de fomento**: situação de cada fonte na última coleta.
- **Sair**: encerra a sessão neste navegador.

## 3. Base de pesquisadores

A base é o que permite ao sistema calcular a aderência e montar o time de cada edital. Sem base, o radar funciona, mas as etapas 03 e 04 ficam sem nomes.

### O que entra na base

| Arquivo | O que o sistema faz com ele |
| --- | --- |
| Planilha da base (.xlsx, no modelo da base) | Cria ou atualiza os perfis e grava a matriz de competências, com nota de 0 a 3 por área |
| Currículo Lattes (.xml ou .zip exportado da Plataforma Lattes) | Lê formação, resumo e produções e sugere notas por área |
| PDF, Word (.docx) ou texto | Guarda o documento e vincula a um pesquisador, escolhido por você ou identificado pelo texto |

Cada arquivo pode ter até 20 MB.

### Importar

1. No menu lateral, abrir **Importar Lattes e documentos**.
2. Arrastar os arquivos para a área indicada ou acionar **Escolher arquivos**. Vários arquivos de uma vez são aceitos.
3. Para PDF e Word, escolher o pesquisador em **Pesquisador do documento**, ou manter **Identificar automaticamente pelo texto**.
4. Acionar **Importar**.
5. Conferir o resultado de cada arquivo: **PROCESSADO**, **DUPLICADO** (o mesmo arquivo já foi enviado) ou **ERRO**, com a explicação.

<figure><img src="/manual/figura-03.jpg" alt="Tela de importação de Lattes e documentos" loading="lazy"><figcaption>Figura 3 – Importação de Lattes e documentos: área de envio, escolha do pesquisador e histórico.</figcaption></figure>

O histórico de importações fica na mesma tela, com data, arquivo, pesquisador e situação.

### Notas por área

Cada pesquisador tem uma nota de 0 a 3 em cada área de competência (Inteligência Artificial / ML, Ciência de Dados, Indústria 4.0 / Smart Cities / IoT, entre outras).

| Tipo de nota | Origem | Como aparece | Peso no cálculo |
| --- | --- | --- | --- |
| Validada | Planilha da base | Laranja | Integral |
| Sugerida | Leitura do Lattes | Azul | 80% da nota |

A validação de uma nota sugerida ocorre pelo registro da nota na planilha da base, seguido de nova importação.

### Consultar a base

Em **Pesquisadores e competências**, os registros são filtrados por nome, área e confiança do perfil. A página de cada pesquisador apresenta:

- potencial de liderança e confiança do perfil;
- notas por área, validadas e sugeridas;
- resumo do Lattes e produção recente;
- documentos vinculados.

### Compartilhar a base com outras contas

A base é privada da conta que a importou. O dono pode autorizar outras contas a consultá-la.

1. Entrar com a conta dona da base.
2. Abrir **Meu perfil e radar** e ir até **Base de pesquisadores compartilhada**.
3. Digitar o e-mail da conta autorizada e acionar **Compartilhar**.
4. Para retirar o acesso, acionar **Remover acesso** ao lado do e-mail.

<figure><img src="/manual/figura-04.jpg" alt="Compartilhamento da base de pesquisadores" loading="lazy"><figcaption>Figura 4 – Compartilhamento da base. A lista inferior indica as bases de outras contas liberadas para consulta.</figcaption></figure>

| A conta autorizada pode | A conta autorizada não pode |
| --- | --- |
| Ver pesquisadores, notas e produções da base | Alterar, importar ou apagar dados da base |
| Usar a base no cálculo de candidatos, no time sugerido e na triagem do radar | Ver currículos e planilhas enviados pelo dono |
|  | Ver editais, minutas e cronogramas do dono |

Na lista de pesquisadores, os nomes que vêm de outra conta têm a etiqueta **base compartilhada**. O compartilhamento deve se restringir a contas autorizadas a tratar esses dados pessoais.

## 4. Etapa 01 · Radar diário

O radar registra as chamadas abertas nas fontes de fomento e as ordena pela aderência à base de pesquisadores da conta.

### Coleta das chamadas

A varredura automática ocorre diariamente às 6h (horário de Salvador) e percorre dez fontes: FAPESB, CNPq, CAPES, FINEP, EMBRAPII, FAPESP, demais FAPs (via CONFAP), ANR, ERC e Horizon Europe. O resultado é comum a todas as contas, por se tratar de informação pública.

O prazo de uma chamada só é registrado quando a data consta literalmente na página da agência. Chamadas sem data verificável aparecem como **não informado**.

O botão **Iniciar radar**, no canto superior direito, responde conforme a idade da última varredura:

| Situação da última varredura | Resultado do clique |
| --- | --- |
| Concluída há menos de 6 horas | Exibe as chamadas dessa varredura, sem nova busca, e informa o horário da próxima busca disponível |
| Concluída há 6 horas ou mais | Executa nova busca nas fontes (1 a 3 minutos) |
| Em andamento | Informa o horário de início e solicita nova consulta em alguns minutos |

A conta administradora executa nova busca a qualquer momento. Duas varreduras não ocorrem em paralelo.

### Leitura da tela

Os quatro indicadores do topo resumem a consulta:

- **Em aberto**: chamadas com inscrições abertas;
- **Novas hoje**: chamadas registradas na coleta do dia;
- **Triagem ≥ 0,50**: chamadas com aderência preliminar a partir de 0,50;
- **Prazo em até 15 dias**: chamadas com encerramento próximo.

As chamadas são agrupadas por agência, com até 15 por grupo; o link **Ver todas** expande o grupo.

<figure><img src="/manual/figura-05.jpg" alt="Tela do radar diário" loading="lazy"><figcaption>Figura 5 – Radar diário: botão Iniciar radar, modos de consulta, indicadores, filtros e chamadas agrupadas por agência.</figcaption></figure>

### Triagem

A triagem é um índice de 0 a 1, calculado a partir do título e do resumo da chamada. O cálculo cruza os termos da chamada com as áreas de competência em que a base da conta possui pesquisadores com nota 2 ou 3. Termos compostos (ex.: “inteligência artificial”) têm peso maior que palavras isoladas.

O índice é preliminar. A aderência de cada pesquisador é calculada somente na etapa 03, após a leitura do edital completo.

### Filtros e modos de consulta

| Controle | Função |
| --- | --- |
| **Última consulta** | Chamadas identificadas ou atualizadas na varredura mais recente |
| **Histórico de oportunidades** | Todas as chamadas já registradas |
| **Limpar resultados** | Esvazia a tela até nova consulta |
| **Área de competência** + **Buscar por área** | Restringe a uma área da taxonomia |
| **abertas / todas / descartadas** | Situação da chamada para a conta |
| Nome da agência | Restringe a uma fonte |

### Ações sobre uma chamada

- **Ler edital**: o sistema localiza o PDF do edital na página da chamada, extrai seu conteúdo, guarda os anexos, identifica as regras de equipe e calcula os candidatos. O processo leva de 1 a 3 minutos. Ao final, a chamada passa a exibir **Abrir edital**.
- **Descartar**: retira a chamada da lista da conta e dos avisos por e-mail. As chamadas descartadas permanecem acessíveis pelo filtro **descartadas**.

A marcação de leitura e de descarte vale apenas para a conta que a realizou.

### Fontes de fomento

A seção **Fontes de fomento**, ao final do radar, informa para cada fonte a data da última coleta, o número de chamadas encontradas e eventuais erros de acesso. A escolha das fontes exibidas no radar é feita em **Meu perfil e radar**.

## 5. Etapa 02 · Análise de editais

Nesta etapa, o edital completo é lido por um modelo de linguagem e convertido em campos estruturados: objetivo, linhas temáticas, valores, vigência, requisitos, documentos, critérios de avaliação, seções do formulário e cronograma.

### Duas formas de iniciar a leitura

1. **A partir do radar**: botão **Ler edital** na chamada (seção 4). Além do edital, o sistema busca os anexos na página da chamada e lê as regras de composição da equipe.
2. **Por envio de arquivo**: na tela **Análise de editais**, campo **Ler um edital**, com PDF, Word ou texto. Nesse caso, os anexos devem ser enviados manualmente e as regras de equipe, lidas pelo botão correspondente na etapa 03.

A leitura leva de 1 a 3 minutos. A página não deve ser fechada durante o processamento.

### Conteúdo da tela

O cabeçalho identifica agência, número, plataforma de submissão, prazo e dias restantes. Abaixo, três blocos:

| Bloco | Conteúdo |
| --- | --- |
| **Resumo do edital** | Objetivo, síntese, linhas temáticas, valores, vigência, documentos exigidos e áreas da taxonomia relacionadas ao edital, com peso de 1 a 3 |
| **Requisitos** | Condições de elegibilidade, classificadas como OBRIGATÓRIO ou DESEJÁVEL |
| **Anexos do edital** | Formulários, modelos de proposta, termos e planilhas guardados para uso na minuta |

<figure><img src="/manual/figura-06.jpg" alt="Análise do edital CT-HIDRO 27/2026" loading="lazy"><figcaption>Figura 6 – Etapa 02 do edital CT-HIDRO 27/2026: seletor de edital em trabalho, resumo e requisitos.</figcaption></figure>

O rodapé do resumo registra o modelo que realizou a leitura e a data. Os dados extraídos devem ser conferidos com o texto oficial antes de qualquer decisão.

### Anexos

O botão **Buscar anexos na página da chamada** procura, entre os links da página, arquivos identificados como anexo, formulário, modelo, termo, declaração, plano de trabalho, orçamento ou planilha. Resultados, erratas, retificações e FAQs são ignorados. O limite é de oito anexos por edital.

Quando o portal exige autenticação ou o arquivo não está em link direto, o anexo pode ser enviado pelo campo **Enviar um anexo** (PDF, Word, Excel ou texto, até 20 MB).

Arquivos em formato antigo (.doc, .xls, .odt) são guardados, mas não são lidos; o roteiro registra um alerta pedindo a conversão para PDF ou .docx.

### Situação do edital

| Situação | Significado |
| --- | --- |
| Em análise | Edital lido, sem minuta gerada |
| Minuta em preparo | Ao menos uma minuta-roteiro gerada |
| Submetido | Proposta enviada à agência |
| Descartado | Edital fora do interesse da conta |
| Encerrado | Prazo vencido ou processo concluído |

A passagem para **Minuta em preparo** ocorre automaticamente na primeira minuta gerada. As demais mudanças são feitas pelo seletor **Situação**, no cabeçalho do edital. Editais submetidos, descartados ou encerrados deixam de gerar avisos por e-mail; os descartados e os encerrados saem do seletor **Edital em trabalho**.

### Vários editais em trabalho

Abaixo da barra de etapas, o seletor **Edital em trabalho** define o edital ativo. As etapas 02 a 05 passam a exibir apenas o conteúdo desse edital.

A opção **Todos os editais** apresenta a visão consolidada da etapa selecionada. Na etapa 02, essa visão é a lista de editais da conta, com prazo, maior aderência, situação, link para a minuta e próxima tarefa do cronograma.

O último edital aberto fica registrado no navegador; ao retornar do radar, as etapas conduzem diretamente a ele.

## 6. Etapa 03 · Pesquisadores candidatos

A etapa relaciona o edital à base de pesquisadores visível para a conta (própria e compartilhada) e propõe uma equipe compatível com as regras do edital. A tela tem quatro blocos, nesta ordem: projeto, regras de equipe, time sugerido e lista completa de candidatos.

### Projeto

Exibe o título provisório e a ideia do grupo registrados na minuta-roteiro. Antes da primeira minuta, exibe o objetivo do edital.

### Quem pode compor a equipe

O sistema extrai do edital e dos anexos as regras de composição da equipe. Para editais lidos a partir do radar, a extração é automática; para os demais, é acionada pelo botão **Ler regras de equipe do edital** (cerca de 1 minuto).

Os campos extraídos são:

- tamanho mínimo e máximo da equipe, quando fixados;
- requisitos da coordenação (titulação, vínculo, Lattes, restrições de bolsa);
- parcerias institucionais exigidas ou permitidas;
- modalidades de bolsa previstas;
- observações (anuências, proposta única por proponente, critérios de julgamento ligados à equipe).

Para cada uma das doze categorias de participante, a tabela informa a situação no edital e o item correspondente:

| Situação | Significado |
| --- | --- |
| Obrigatório | O edital exige a presença |
| Permitido | O edital admite |
| Não permitido | O edital veda |
| Edital não trata | O texto não menciona a categoria |

As categorias são: pesquisadores doutores; pesquisadores mestres; pós-doutorandos; estudantes de doutorado, de mestrado e de graduação; técnicos e apoio; pesquisadores de outras instituições; pesquisadores do exterior; empresas; órgãos públicos; sociedade civil e comunidades.

<figure><img src="/manual/figura-07.jpg" alt="Regras de composição da equipe" loading="lazy"><figcaption>Figura 7 – Regras de composição da equipe lidas do CT-HIDRO 27/2026, com a situação de cada categoria e o item do edital.</figcaption></figure>

### Aderência

A aderência de cada pesquisador ao edital é um índice de 0 a 1, calculado de forma determinística:

```latex
A = 0{,}7 \cdot \frac{\sum_i p_i \cdot n_i / 3}{\sum_i p_i} + 0{,}3 \cdot T
```

em que p\_i é o peso da área i no edital (1 a 3), n\_i é a nota do pesquisador na área (0 a 3; nota sugerida multiplicada por 0,8) e T é a razão entre o número de termos do edital (palavras-chave e linhas temáticas) encontrados no perfil e nas produções dos últimos oito anos e o menor valor entre o total de termos e seis, limitada a 1.

São listados os pesquisadores com aderência a partir de 0,15. As pendências (Lattes não importado, doutorado ausente quando exigido, confiança baixa do perfil) são informadas, mas não eliminam o nome.

### Time sugerido da nossa base

O time é montado em quatro passos:

1. Exclusão dos nomes marcados com ✗; prioridade aos marcados com ✓.
2. Coordenação: pesquisador com doutorado e maior aderência.
3. Pesquisadores: a cada vaga, entra quem cobre o maior peso de áreas do edital ainda descobertas; em empate, a maior aderência. O mínimo é 0,30, reduzido para 0,20 quando o nome cobre uma área descoberta.
4. Estudantes: até duas vagas, quando o edital permite estudantes, para nomes da base identificados como estudantes, com aderência a partir de 0,20.

O tamanho do time segue o máximo do edital; na ausência dele, adota-se seis pessoas como referência. A titulação é inferida do campo de formação da base:

| Titulação inferida | Exemplo de texto na base |
| --- | --- |
| Doutorado | “Doutorado em Modelagem Computacional” |
| Mestrado | “Mestrado em Administração Pública” |
| Graduação | “Engenharia de Computação” |
| Estudante | “em andamento”, “discente”, “iniciação científica”, “perfil em formação” |
| A confirmar | Texto ausente ou insuficiente |

Abaixo do time, o sistema lista as áreas cobertas e emite alertas: ausência de doutor para coordenar, áreas sem cobertura, número de membros inferior ao mínimo do edital, estudantes vedados ou ausentes na base.

<figure><img src="/manual/figura-08.jpg" alt="Time sugerido e lista de candidatos" loading="lazy"><figcaption>Figura 8 – Time sugerido e início da lista de candidatos. Os nomes foram substituídos por rótulos para preservar os dados pessoais.</figcaption></figure>

### Lista completa e avaliação

A tabela **Todos os candidatos da base** apresenta, para cada nome: aderência, justificativa (notas por área, termos encontrados, produção relacionada), pendências, papel sugerido e os botões de avaliação.

| Ação | Efeito |
| --- | --- |
| ✓ | Confirma a indicação; o nome passa a ter prioridade no time |
| ✗ | Rejeita a indicação; o nome sai do time e do roteiro |
| **Recalcular candidatos** | Refaz o cálculo após importações ou mudanças na base |

Na visão **Todos os editais**, a etapa exibe o time de cada edital em trabalho e marca com “em N editais” quem foi sugerido para mais de uma proposta.

## 7. Etapa 04 · Minutas de submissão

A minuta-roteiro é um documento Word que orienta a redação da proposta. O sistema não redige o projeto: descreve, seção por seção, o que o edital e os anexos exigem, como cada parte será avaliada e quem da equipe responde por ela. O texto final é elaborado pelo grupo e enviado pelo proponente na plataforma indicada no edital.

### Gerar o roteiro

1. Selecionar o edital em **Edital em trabalho** e abrir a etapa **04 Minutas de submissão**.
2. Conferir os anexos listados. Anexos com modelo de proposta (ex.: “Anexo I – Modelo Estruturado de Proposta”) definem a estrutura e a ordem das seções do roteiro.
3. Opcionalmente, descrever a ideia do grupo no campo **Ideia do grupo**. Sem ideia definida, o roteiro orienta a construção a partir das linhas temáticas do edital.
4. Acionar **Gerar minuta-roteiro**. O processamento leva de 2 a 4 minutos.
5. Ao final, o sistema abre a página do roteiro. O botão **Baixar em Word (.docx)** fica no topo.

Cada geração cria uma nova versão; as anteriores permanecem em **Roteiros gerados**.

<figure><img src="/manual/figura-09.jpg" alt="Página da minuta-roteiro" loading="lazy"><figcaption>Figura 9 – Página da minuta-roteiro, com o botão de download em Word, a síntese do edital, os requisitos eliminatórios e os alertas.</figcaption></figure>

### Fontes de informação do roteiro

| Fonte | Uso no roteiro |
| --- | --- |
| PDF do edital | Regras, critérios, limites, documentos, orçamento e prazos |
| Anexos guardados | Estrutura das seções, modelos e termos exigidos |
| Time sugerido (etapa 03) | Equipe, papéis e indicação de quem escreve cada seção |
| Ideia do grupo | Título provisório e direcionamento dos textos iniciais |
| Plano interno (etapa 05) | Cronograma de preparação, incluído no arquivo no momento do download |

O modelo de linguagem recebe a instrução de não inventar números, parceiros, resultados ou referências. Informações ausentes nos documentos são marcadas como tal.

### Estrutura do documento Word

1. **Cabeçalho**: chamada, prazo, plataforma, página oficial e título provisório.
2. **O que o edital espera**: síntese do objeto e requisitos eliminatórios.
3. **Equipe**: pessoas, papéis e contribuição esperada; lacunas a preencher.
4. **Roteiro por seção**: para cada seção, o que se pede, como será avaliada, limite de caracteres ou páginas, quem escreve, item de origem, perguntas orientadoras e texto inicial com marcadores \[entre colchetes\].
5. **Documentos a providenciar**: documento, item que o exige, responsável e observações (formato, assinatura, tamanho).
6. **Orçamento**: teto, contrapartida, itens financiáveis e vedações.
7. **Cronograma**: marcos do edital e plano interno com responsáveis.
8. **Pendências e alertas**: decisões do grupo e inconsistências identificadas entre edital e anexos.

Os marcadores entre colchetes indicam informação que só o grupo pode fornecer, como o nome do município parceiro ou o número de eventos registrados.

<figure><img src="/manual/figura-10.jpg" alt="Seção do roteiro" loading="lazy"><figcaption>Figura 10 – Uma seção do roteiro: o que se pede, como será avaliada, perguntas para o grupo e texto inicial com marcadores.</figcaption></figure>

### Onde baixar

O link de download aparece em três lugares: na página do roteiro, na lista **Roteiros gerados** da etapa 04 e na lista de editais (**Baixar minuta (Word)**, abaixo da situação). Na visão **Todos os editais**, a etapa 04 reúne o último roteiro de cada edital.

### Projeto já escrito

Quando o grupo já possui um texto, a opção **Já tem um projeto escrito? Compare com o edital seção por seção** recebe o arquivo (PDF, Word ou texto) e produz uma minuta de adequação. Para cada seção, ela indica o que o edital pede, o que o projeto contém, o ajuste sugerido e a situação: pronta, ajustar ou falta conteúdo.

## 8. Etapa 05 · Cronograma e alertas

A etapa reúne as datas oficiais do edital e o plano interno de preparação da proposta, e alimenta a agenda e os avisos por e-mail.

### Cronograma do edital

Os marcos lidos do edital (lançamento, impugnação, submissão, julgamento, resultado preliminar, recurso, resultado final) aparecem em ordem cronológica. O marco seguinte é destacado em laranja; os já transcorridos, em azul. O bloco **Próximos alertas** informa os dias restantes até os quatro marcos seguintes.

### Confirmação do prazo

O prazo de submissão pode aparecer com valores diferentes no edital e na página da agência. Quando isso ocorre, a tela exibe a divergência em dias e recomenda a conferência no texto oficial.

Para confirmar:

1. Ajustar a data em **Prazo de submissão**, se necessário.
2. Acionar **Confirmar prazo e gerar plano**.

O prazo confirmado passa a valer para os avisos, a lista de editais e o plano interno.

### Plano interno de preparação

O plano é calculado de trás para frente a partir do prazo confirmado, com margem de dois dias antes do encerramento. São dez tarefas, distribuídas conforme a linha do tempo abaixo.

<ol class="ajuda-plano" aria-label="Dez tarefas distribuídas de D-30 a D-2 antes do prazo confirmado"><li><span class="ajuda-d">D-30</span><span class="ajuda-trilho"><i style="left:0.0%"></i></span><span>Confirmar equipe e coordenação</span></li><li><span class="ajuda-d">D-25</span><span class="ajuda-trilho"><i style="left:16.7%"></i></span><span>Reunião de alinhamento da proposta</span></li><li><span class="ajuda-d">D-21</span><span class="ajuda-trilho"><i style="left:30.0%"></i></span><span>Primeira versão das seções técnicas</span></li><li><span class="ajuda-d">D-18</span><span class="ajuda-trilho"><i style="left:40.0%"></i></span><span>Orçamento preliminar</span></li><li><span class="ajuda-d">D-14</span><span class="ajuda-trilho"><i style="left:53.3%"></i></span><span>Revisão técnica interna</span></li><li><span class="ajuda-d">D-10</span><span class="ajuda-trilho"><i style="left:66.7%"></i></span><span>Cartas de anuência e documentos</span></li><li><span class="ajuda-d">D-7</span><span class="ajuda-trilho"><i style="left:76.7%"></i></span><span>Versão final do texto</span></li><li><span class="ajuda-d">D-5</span><span class="ajuda-trilho"><i style="left:83.3%"></i></span><span>Cadastro na plataforma</span></li><li><span class="ajuda-d">D-3</span><span class="ajuda-trilho"><i style="left:90.0%"></i></span><span>Assinaturas e aprovação</span></li><li><span class="ajuda-d">D-2</span><span class="ajuda-trilho"><i style="left:93.3%"></i></span><span>Submissão (margem de 2 dias)</span></li></ol>

Quando faltam menos de 30 dias, as datas são comprimidas proporcionalmente, sem tarefas no passado e com a ordem preservada.

Em cada tarefa, a tabela permite marcar a conclusão, alterar a data e registrar o responsável. As alterações são gravadas ao sair do campo. Tarefas abertas com data vencida aparecem com a indicação **atrasada**.

Ao reconfirmar o prazo, o sistema refaz apenas as tarefas abertas; as concluídas e os responsáveis já registrados são mantidos.

<figure><img src="/manual/figura-11.jpg" alt="Cronograma e plano interno" loading="lazy"><figcaption>Figura 11 – Etapa 05: cronograma do edital, próximos alertas, prazo confirmado e plano interno com datas e responsáveis.</figcaption></figure>

### Agenda (.ics)

O link **Baixar para a agenda (.ics)** gera um arquivo compatível com Google Agenda, Outlook e Apple Calendário. O arquivo contém os marcos do edital e as tarefas abertas, como eventos de dia inteiro, com lembrete na véspera.

Na visão **Todos os editais**, a etapa 05 apresenta uma agenda única, organizada por mês, com os marcos e as tarefas de todos os editais em trabalho. O link correspondente gera um .ics com todos eles.

### Avisos por e-mail

A cada dia, às 6h, cada conta recebe um único e-mail, enviado por sanvalebert@gmail.com com o nome Radar de Fomento, quando houver ao menos um dos itens:

| Aviso | Regra |
| --- | --- |
| Prazo de submissão | Faltam 7, 3 ou 1 dia para o prazo confirmado (ou, na falta dele, o prazo lido) |
| Tarefas do cronograma | Tarefas abertas com data no dia ou no dia seguinte |
| Chamadas novas | Chamadas registradas no dia com triagem a partir de 0,50 em relação à base da conta, nas fontes que a conta acompanha |

Cada aviso é enviado uma única vez. Editais descartados, encerrados ou submetidos não geram avisos.

## 9. Exemplo completo: Chamada CNPq/MCTI/FNDCT – CT-HIDRO nº 27/2026

O percurso abaixo foi executado no sistema em dezembro de 2026, com a Chamada CT-HIDRO nº 27/2026 – Vulnerabilidades em Eventos Climáticos Extremos. Prazo de submissão: 01/02/2027, na Plataforma Integrada Carlos Chagas.

**Etapa 01 · Radar.** A chamada consta no grupo CNPq, com prazo 01/02/2027. Ação: **Ler edital**.

**Etapa 02 · Análise.** O sistema leu o PDF da chamada e guardou dois anexos encontrados na página do CNPq:

- Anexo I – Modelo Estruturado de Proposta (.docx);
- Anexo II – Termo de Compromisso (.docx).

O resumo registrou projetos de PD&I sobre vulnerabilidades locais a eventos extremos de tempo e clima, valores entre R$ 2 milhões e R$ 5 milhões por projeto e execução em até 48 meses.

**Etapa 03 · Candidatos.** Regras de equipe extraídas:

| Item | Regra lida |
| --- | --- |
| Tamanho da equipe | Não fixado |
| Coordenação | Doutor, com vínculo celetista ou estatutário com a instituição executora (item 3.2.1) |
| Parcerias obrigatórias | Uma instituição de PD&I diferente da executora e uma prefeitura ou consórcio de municípios, com Termo de Anuência (itens 3.4.1 e 3.4.3) |
| Estudantes | Permitidos, nos três níveis (item 6.5.3) |
| Empresas | Permitidas como instituições de PD&I parceiras (item 3.4.1) |
| Propostas por proponente | Uma (itens 4.5.3 e 6.8) |

Com a base de 32 pesquisadores, o sistema listou 19 candidatos na conta dona da base e 18 na conta com acesso compartilhado, em que o mesmo edital foi lido em separado. Nesta última, propôs um time de seis pessoas: coordenação com doutorado (aderência 0,49), três pesquisadores e dois estudantes. As áreas Indústria 4.0 / Smart Cities / IoT, Ciência de Dados e Computação de Alto Desempenho ficaram cobertas.

**Etapa 04 · Minuta.** Ideia informada: monitoramento de alagamentos em município da Região Metropolitana de Salvador, com sensores de baixo custo e modelos de previsão. O roteiro gerado tem 18 seções, na ordem do Anexo I, e registrou alertas sobre inconsistências entre o edital e os anexos, como a referência a um subitem inexistente.

**Etapa 05 · Cronograma.** Marcos lidos do edital:

| Marco | Data |
| --- | --- |
| Lançamento | 04/12/2026 |
| Prazo para impugnação | 14/12/2026 |
| Submissão (até 18h30, horário de Brasília) | 01/02/2027 |
| Julgamento | 22/03/2027 |
| Resultado preliminar | 08/04/2027 |
| Recurso | 19/04/2027 |
| Resultado final | 25/05/2027 |

Com o prazo confirmado em 01/02/2027, o plano interno vai de 02/01/2027 (confirmar equipe e coordenação) a 30/01/2027 (submissão com margem de dois dias).

## 10. Dúvidas, problemas e glossário

### Dúvidas frequentes

**Outra pessoa vê o que faço na plataforma?** Não. Editais, candidatos, minutas, cronogramas e documentos enviados são visíveis apenas para a própria conta. A exceção é a base de pesquisadores, quando o dono a compartilha (seção 3).

**O radar mostra chamadas que não interessam.** Desmarcar as fontes em **Meu perfil e radar** ou usar **Descartar** em cada chamada.

**O sistema submete a proposta?** Não. A submissão é feita pelo proponente, com as próprias credenciais, na plataforma da agência.

**Há limite de uso?** Não há limite no momento. A contagem mensal de editais lidos e minutas geradas aparece em **Meu perfil e radar**.

**Posso trabalhar com vários editais ao mesmo tempo?** Sim. O seletor **Edital em trabalho** alterna entre eles, e a opção **Todos os editais** consolida times, minutas e agenda.

### Solução de problemas

| Sintoma | Causa provável | Procedimento |
| --- | --- | --- |
| Etapa 03 sem candidatos | Conta sem base de pesquisadores | Importar a base ou solicitar compartilhamento ao dono; depois, **Recalcular candidatos** |
| Time sem coordenação | Nenhum candidato identificado com doutorado | Conferir o campo de formação na planilha da base ou marcar ✓ em quem pode coordenar |
| Prazo divergente | Edital e página da agência informam datas diferentes | Conferir o texto oficial e confirmar o prazo na etapa 05 |
| Roteiro sem anexos | Anexos fora de link direto ou portal com autenticação | Enviar os anexos pelo campo **Enviar um anexo** e gerar nova versão |
| Anexo não lido | Formato .doc, .xls ou .odt | Converter para PDF ou .docx e enviar de novo |
| E-mail de confirmação ausente | Mensagem na caixa de spam ou endereço digitado com erro | Verificar o spam; repetir o cadastro ou usar **Entrar com Google** |
| Geração da minuta interrompida | Edital com muitos anexos extensos excede o tempo de processamento | Gerar novamente; persistindo, enviar apenas os anexos de modelo de proposta |
| Fonte com erro no radar | Site da agência fora do ar ou alterado | Aguardar a próxima varredura; o erro fica registrado em **Fontes de fomento** |

### Limitações conhecidas

| Limitação | Consequência para o uso |
| --- | --- |
| Leitura de editais, anexos e regras de equipe por modelo de linguagem | Campos extraídos podem conter omissões ou erros; a conferência com o texto oficial é obrigatória antes da submissão |
| Prazo do radar registrado apenas quando a data consta na página da agência | Parte das chamadas aparece com prazo não informado até a leitura do edital |
| Anexos de portais com autenticação (ex.: FINEP) | O sistema não os baixa; o envio manual é necessário |
| Titulação inferida de texto livre da base | Nomes podem ser classificados como “A confirmar” ou com nível incorreto |
| Tempo máximo de processamento de 5 minutos por operação | Minutas de editais com muitos anexos extensos podem não ser concluídas |
| Ausência de arquivo-modelo da planilha da base para download | A planilha deve seguir o modelo já usado pela conta dona da base |
| Avisos enviados por conta Gmail, com limite diário de envio do provedor | Volume elevado de contas pode exigir serviço de e-mail dedicado |
| Edição colaborativa de editais, minutas e cronogramas entre contas | Não disponível nesta versão; apenas a base de pesquisadores é compartilhável |

### Privacidade

Os dados são tratados conforme a [Política de privacidade](https://radar-fomento.vercel.app/privacidade) e os [Termos de uso](https://radar-fomento.vercel.app/termos). Contato: sanvalebert@gmail.com.

### Glossário

| Termo | Definição |
| --- | --- |
| Aderência | Índice de 0 a 1 que mede a correspondência entre o perfil de um pesquisador e o edital (seção 6) |
| Anexo | Documento publicado com o edital: modelo de proposta, formulário, termo, planilha |
| Base compartilhada | Base de pesquisadores de outra conta, liberada para consulta |
| Chamada | Oportunidade de fomento registrada pelo radar; torna-se edital após a leitura |
| Edital em trabalho | Edital selecionado na barra de etapas |
| Marco | Data oficial do edital (submissão, julgamento, resultado) |
| Minuta-roteiro | Documento Word que orienta a redação da proposta |
| Plano interno | Tarefas de preparação calculadas a partir do prazo confirmado |
| Prazo confirmado | Data de submissão validada pelo usuário na etapa 05 |
| Time sugerido | Equipe proposta a partir da base, respeitando as regras do edital |
| Triagem | Índice preliminar de 0 a 1 da chamada em relação à base da conta (seção 4) |
| Varredura | Coleta das chamadas nas fontes de fomento |
