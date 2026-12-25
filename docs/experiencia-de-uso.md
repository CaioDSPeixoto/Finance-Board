# Experiência de uso: simples, resumo primeiro, detalhe sob demanda

Regra que vale mais que qualquer funcionalidade dos outros documentos: **se lançar for lento ou confuso, o usuário para de lançar e todo o resto perde o valor.**
Este documento define como as funcionalidades de `produto.md` aparecem na tela. Quando houver conflito de complexidade, vale este.

## 1. Princípios

1. **Uma tela de resumo responde três perguntas:** "estou bem?", "o que vence?", "quanto ainda posso gastar?".
2. **Três níveis:** resumo (sempre visível), lista (um toque), detalhe e cálculo (dois toques). Nada de tela cheia de campos.
3. **Lançar em até 10 segundos e 4 toques.** O que pode ser deduzido (data, cartão, categoria) vem preenchido.
4. **Só aparece o que importa agora.** Alertas e módulos avançados surgem quando há motivo, não ficam ocupando espaço.
5. **Linguagem simples.** Sem "competência", "CET", "rolagem" na tela principal. Termos técnicos só no detalhe, com uma frase explicando.
6. **Um número, uma conta visível.** Todo valor calculado tem "ver como foi calculado" no detalhe.
7. **Uma ação principal por tela.** O botão "+" fica sempre à mão.
8. **Funciona com dados incompletos.** O app não bloqueia nada por falta de cadastro. Mostra o que falta ("2 de 5 configurados").
9. **Celular primeiro.** Instalável na tela inicial do celular (PWA), com a versão de computador como extensão.

## 2. Navegação

**Estado atual (v2.1):** a barra de baixo tem quatro abas, **Início**, **Lançamentos**, **Cartões** e **Menu**, e um botão **Lançar** em forma de pílula logo acima dela, oculto para o leitor. O Menu abre as telas de cadastro e configuração, cada uma com voltar para o Menu:

| Item do Menu | Conteúdo |
|---|---|
| **Contas** | Saldo de cada conta, incluindo a Padrão, e cadastro de conta nova |
| **Contas fixas** | Gastos e entradas que se repetem todo mês |
| **Família** | Lista das famílias: a atual no topo, as outras para trocar com um toque, criar família e entrar com código de convite. Um toque na atual abre Configurar família: nome (dono), membros (um toque abre mudar papel ou remover), convites e, no fim, sair ou excluir a família |

**Convite:** o dono escolhe o papel e gera o convite. O cartão do convite mostra o código e o link, com Enviar link (compartilhar do celular), Copiar link, Copiar código e Excluir convite, este para convites ainda não usados. Quem recebe pode abrir o link ou digitar o código: na tela de entrar, em "Recebi um convite", ou em Família, em "Entrar com código de convite", para quem já tem conta. Remover membro, excluir convite, sair e excluir família pedem confirmação numa janela; excluir a família pede ainda o nome digitado.

A conta **Padrão** existe em toda família e recebe tudo o que é pago ou recebido sem escolher uma conta. Ela entra no saldo como qualquer outra. Quem não cadastra contas usa só ela e nem vê o seletor de conta.

Uma barra no topo mostra o nome da família e o **sino de notificações**: o número em vermelho conta os avisos novos (conta ou fatura atrasada ou vencendo em até 3 dias, cartão com 80% ou mais do limite usado), e ao abrir a lista o número zera neste aparelho. Ao **trocar de família**, a tela escurece por pouco mais de um segundo com o nome da família nova e o conteúdo entra de novo, para ficar claro que o lugar mudou.

Na folha de lançar, as seis categorias em botão são as mais usadas pela família nos últimos 90 dias, e a descrição sugere as descrições já usadas; escolher uma sugestão já marca a categoria dela.

Em **Menu > Metas**, a pessoa diz quanto quer juntar, até quando e de onde sai o dinheiro. O app cria uma conta para a meta e, todo mês, um lançamento "guardar" com o valor sugerido e o motivo (mês mais apertado ou mais folgado que a média). Em "Guardar" informa-se quanto foi guardado de fato, mesmo que seja menos que o sugerido; o que faltar é redistribuído nos meses seguintes. O resumo do mês no Início mostra quanto era para guardar e quanto foi guardado.

Na aba Cartões, cada cartão aparece como um cartão de plástico com a cor do banco (Nubank roxo, Inter laranja, Santander vermelho e assim por diante), o logo ou a sigla do banco e a bandeira, e mostra a fatura a pagar (ou a atual) e a barra de limite. Os logos de Nubank, Mercado Pago, Visa, Mastercard e American Express são os traçados oficiais do Simple Icons; os demais aparecem como sigla na cor da marca. Ao abrir, a fatura do mês traz o total, as compras com a parcela de cada uma, os pagamentos e o botão Pagar fatura, com a escolha "Paguei a fatura toda" ou "Paguei só uma parte". A compra no cartão sai pela mesma folha de lançar: em Gasto, "Pagar com" troca a conta pelo cartão e abre o número de parcelas (à vista até 24x). As faturas já fechadas e não pagas que vencem nos próximos 7 dias, ou que já venceram, aparecem no Início junto dos próximos vencimentos e entram em "a pagar" e "vencidos". Em Lançamentos, "Faturas do mês" lista todas as que vencem no mês. A fatura ainda aberta para compras pode ser paga antes, e uma compra nova depois disso volta a deixar valor em aberto nela.

Desenho completo, a ser alcançado nas fases seguintes (Planejar na v2.2):

| Aba | Conteúdo |
|---|---|
| **Início** | Resumo de tudo (seção 3) |
| **Lançamentos** | A pagar, a receber e pagas, do mês |
| **Cartões** | Cada cartão com fatura e limite |
| **Planejar** | Previsão, plano de pagamento, dívidas e financiamentos |
| **Menu** | Contas, contas fixas, família e, depois, investimentos, metas, lembretes anuais, categorias, \\ em pílula acima da barra, em todas as telas.

## 3. Tela Início (resumo)

No máximo seis blocos, nesta ordem. Cada um abre o detalhe com um toque.

1. **Termômetro de saúde:** semáforo (verde, amarelo, vermelho, com ícone para não depender só de cor) e **uma frase** com a causa principal. Exemplo de texto: "Seu mês não fecha: faltam R$ X para cobrir o essencial e as parcelas." Toque abre os 8 indicadores.
2. **Hoje:** um único **Saldo**, somando todas as contas, a pagar nos próximos 7 dias, a receber. O saldo de cada conta fica na tela Contas, aberta com um toque no Saldo.

   **Estado atual:** logo abaixo do Saldo fica o **Resumo do mês**: entradas do mês (e quanto já foi recebido), saídas do mês (contas, contas fixas e faturas que vencem no mês, e quanto já foi pago), a sobra ou falta do mês (entradas menos saídas) e o **saldo previsto no fim do mês** (saldo de hoje mais o que falta receber menos o que falta pagar até o fim do mês, incluindo o que já venceu e não foi pago ou recebido). Contas com valor aproximado entram pelo valor estimado. Um toque abre Lançamentos.
3. **Próximos vencimentos:** as 5 próximas contas, cada uma com botão **Pagar**.
4. **Cartões:** carrossel com um cartão por vez: fatura atual, "vence em N dias", barra de limite em três faixas (dentro, excedente, acima). Toque abre a fatura.
5. **Previsão:** gráfico pequeno do saldo dia a dia nos próximos 30 dias, com marca no primeiro dia no vermelho. Toque abre o Planejar.
6. **Atenção:** de zero a três cartões que **só aparecem quando há motivo**: conta vencida, excedente de cartão, IPTU em 30 dias, fatura acima do limite, FGTS sem conferir há meses, plano de dívida do mês.

O modo reestruturação (9.11 do escopo) aparece como **um aviso calmo** dentro de "Atenção", nunca como tela que substitui o Início.
O botão de **ocultar valores** (olho) fica no topo, como hoje.

## 4. Lançar rápido

### 4.1 Gasto (o caso mais comum)
Abre uma folha de baixo para cima, com o **teclado numérico já aberto**:

1. **Valor.** Digita os números e a vírgula entra sozinha (centavos). Exemplo: "4590" vira 45,90.
2. **Categoria:** as 6 mais usadas como botões. Se o usuário digitar um título, o app **sugere** a categoria pelo histórico.
3. **Como paguei:** botões com o **último cartão usado** já marcado, os outros cartões, "Conta" e "Vai pagar depois".
4. **Salvar.**

Tudo o mais fica **preenchido por padrão e escondido**: data de hoje (botões "ontem" e "outra data"), título opcional (se vazio, usa a categoria), observação, tags, anexo. Um link "mais detalhes" abre esses campos.

**Parcelas:** quando o meio de pagamento é um cartão de crédito, aparece uma linha pequena "1x" e, ao tocar, abre o seletor de parcelas. Ficou em 1x, não pede mais nada.

Depois de salvar, uma mensagem de uma linha confirma o efeito: "Fatura do Cartão X: R$ 1.230. Limite livre: R$ 770." Em vez de pedir confirmação, oferece **Desfazer** por alguns segundos.

### 4.2 Entrada (receita)
Mesmo fluxo. Um botão de alternância "Gasto | Entrada" no topo da folha. Categorias de entrada (salário, extra, reembolso).

### 4.3 Conta a pagar ou a receber (boleto, conta de luz)
Toque em "Vai pagar depois" (ou "Vai receber"):
1. **Valor.**
2. **Vencimento:** botões "hoje", "amanhã", "esta semana", ou calendário.
3. **Título** (aqui o título ajuda, mas pode pular).
4. Chave **"Repete todo mês"**: ligando, abre frequência (mensal por padrão) e valor fixo ou estimado. Esse é o cadastro de conta fixa.

### 4.4 Pagar uma conta que já existe
Na lista ou no Início, **Pagar** abre duas opções grandes:
- **Paguei normal** (conta ou dinheiro): confirma valor e data (padrões preenchidos).
- **Paguei no cartão:** escolhe o cartão, informa o **total cobrado** e as **parcelas**. A tela mostra na hora o custo: "Você pagou R$ 150 a mais (cerca de X% ao mês)". Esse passo é o que faz o app mostrar o custo real do ciclo de crédito. Se passar do teto de crédito do mês, pede confirmação.

### 4.5 Atalhos que economizam toques
- **Repetir último lançamento** (um toque, ajusta só o valor).
- **Favoritos:** os 5 lançamentos mais frequentes aparecem como botões na folha (mercado, combustível, almoço).
- **Duplicar** um lançamento da lista.
- **Atalho na tela inicial do celular** que abre direto a folha de lançar.
- **Gesto na lista:** deslizar para a direita **paga**, para a esquerda **adia ou exclui** (com desfazer). Substitui o modo de seleção em massa de hoje.

### 4.6 Regras para não complicar
- Campo obrigatório só **valor** e **como paguei**. Categoria tem sugestão automática. Se o usuário não escolher, vai para "Sem categoria", e o app lembra depois de classificar.
- Nenhuma tela de lançamento com mais de **seis campos visíveis**.
- Sem confirmação "tem certeza?" para criar. Confirmação só para excluir definitivo, e mesmo assim com desfazer quando possível.
- O app lembra o último cartão, a última categoria por título e a data padrão.

## 5. Detalhar (de resumo para o número exato)

Qualquer bloco do Início leva a uma tela com a mesma estrutura:
**total no topo, lista embaixo, filtros escondidos num ícone, e um botão "ver como foi calculado"**.

| De onde | Para onde | O que mostra |
|---|---|---|
| Termômetro | Saúde | 8 indicadores, cada um com valor, faixa, fórmula e o que fazer |
| Hoje | Contas | lista do mês, dividida em "vencidas", "a pagar", "a receber", "pagas" |
| Cartão | Fatura | compras da fatura, parcelas, limite em três faixas, taxa observada |
| Previsão | Planejar | saldo por dia, meses mais apertados, o que entra em cada dia |
| Atenção | A tela do assunto | por exemplo, o plano de pagamento do mês |

Filtros (status, categoria, cartão, texto) existem, mas **ficam escondidos** atrás de um ícone de filtro. O padrão da lista é "o que importa agora" (vencidas e próximas), não "tudo do mês".

## 6. Onde cada funcionalidade vive

| Nível | Funcionalidades |
|---|---|
| **1. Sempre à vista (Início)** | Saúde, hoje, próximos vencimentos, cartões, previsão curta, atenção |
| **2. Um toque** | Lista de contas, fatura do cartão, previsão completa, plano de pagamento do mês, dívidas e financiamentos, metas |
| **3. Dentro de "Mais" ou "detalhes"** | Simulador de compra, simulador de pagar conta, consolidação, quitação antecipada, FGTS, lembretes anuais, investimentos, categorias, orçamento, exportar, relatório de dívidas |

O **simulador de compra** é acionado por um botão "Simular" dentro da folha de lançar (quando o valor é alto ou o usuário toca em "estou pensando em comprar"), e também em Cartões. Responde em uma tela: "melhor cartão: X, porque...".

## 7. Primeira configuração (até 5 minutos, pulável)

Assistente com cinco passos curtos. Cada um pode ser pulado e retomado, e o app mostra "3 de 5 concluídos" no Início.

1. **Renda:** valor líquido mensal e dia do recebimento.
2. **Cartões:** nome, limite, dia de fechar, dia de vencer. Um por vez, botão "adicionar outro".
3. **Dívidas:** financiamento, empréstimo, parcelas de cartão. Nome, parcela, parcelas restantes, taxa (se souber).
4. **Contas fixas:** lista pronta para ligar (aluguel ou financiamento, condomínio, luz, água, internet, celular, escola, plano de saúde). Liga, informa o valor e o dia.
5. **Lembretes anuais:** IPTU, IPVA, outros. Município e estado só se for relevante.

Quem pula tudo e vai direto lançar também consegue usar. O app só avisa que algumas análises ficam imprecisas.

## 8. O que sai ou muda em relação à v1

| Na v1 | Na v2 |
|---|---|
| Formulário único longo com cartão, fixa, parcelas, tags e notas | Folha de lançar curta, com detalhes escondidos |
| Seis abas dentro do board (lista, planejamento, dívidas, métricas, cartões, metas) | Cinco abas do app. Métricas e planejamento viram **Planejar**, com o resumo no Início |
| Seis tipos de filtro de vencimento e cinco de ordenação sempre visíveis | Padrão "o que importa agora" e filtros atrás de um ícone |
| Modo de seleção com ações em massa | Gestos de deslizar, e ações em massa só dentro dos detalhes |
| Saldo acumulado escondido num botão | Saldo de hoje no Início, e histórico no detalhe |
| Notificações em um sino com muitos grupos | Bloco "Atenção" no Início com no máximo três itens, e o sino só para alertas novos |
| Troca de board no cabeçalho | Se for uso individual ou de casal, some do dia a dia (ver `produto.md`) |

## 9. Visual

- Valores em fonte grande, textos curtos, uma cor de destaque.
- Todo texto e toda cor das telas vêm de um lugar só, para permitir outros idiomas e cores escolhidas pelo cliente (ver `padronizacao-de-textos-e-cores.md`).
- **Estado atual:** tema escuro com destaque menta por padrão e [identidade da Caju](caju/README.md), cartões com borda fina, ícones em todas as linhas e ações, etiquetas coloridas para a situação (pago, vence hoje, vencido, em aberto) e barras de progresso feitas só com valores reais (recebido sobre entradas, pago sobre saídas, limite usado). Celular primeiro, com menu lateral a partir de tablet. O padrão completo está em `padronizacao-de-textos-e-cores.md`, seção 4.
- Semáforo sempre com ícone e texto, para não depender só de cor.
- Modo claro e escuro, como hoje.
- Estados de carregamento rápidos (esqueletos), sem telas bloqueantes.
- Acessibilidade básica: alvos de toque grandes, contraste, navegação por teclado.

### Mascote e identidade visual

A Caju é a capivara que representa o Finance Board. Veja a [identidade visual](caju/README.md) e o [levantamento da fase 3](fase-3.md#levantamento-consolidado).

O mascote acompanha a navegação com uma presença discreta e consistente. O usuário pode tocar nele para pedir uma explicação sobre a tela atual. Quando houver algo útil a sugerir, ele oferece uma mensagem curta e uma ação opcional.

| Momento | Exemplo de fala | Ação |
|---|---|---|
| Primeiro acesso | “Vamos começar pelo saldo que você tem hoje?” | Cadastrar conta |
| Início com vencimento próximo | “Uma conta vence amanhã. Quer conferir?” | Ver conta |
| Compra parcelada | “O valor total ocupa o limite agora. Veja como as parcelas ficam nas faturas.” | Ver parcelas |
| Meta atingida | “Você chegou à sua meta!” | Ver progresso |
| Mês com saldo previsto negativo | “As saídas previstas superam o saldo e as entradas. Vamos conferir os próximos vencimentos?” | Ver previsão |

**Critérios de aceite propostos**

- Usar um tom acolhedor e direto, sem culpa, pressão ou comemorações diante de dificuldades financeiras.
- Basear as sugestões nos dados calculados pela API. Respeitar a família ativa, as permissões e a ocultação de valores. Nunca efetuar uma operação financeira por iniciativa própria.
- Permitir dispensar dicas e reduzir a frequência das intervenções. Evitar repetir a mesma dica a cada troca de tela.
- Manter campos, teclado, navegação e ações principais livres. Preservar o fluxo rápido de lançamento e oferecer as informações essenciais mesmo com as dicas desligadas.
- Validar contraste, redução de movimento, leitura por tecnologias assistivas e reconhecimento do personagem em tamanho de ícone.
- Comparar protótipos do Início, Lançar e Cartões antes de decidir a extensão da reformulação visual. Manter textos e temas centralizados.

## 10. Como medir se ficou simples

Testes de uso cronometrados:
1. Lançar um gasto de cartão: **meta de 8 segundos e 4 toques** ou menos.
2. Lançar uma conta a pagar com vencimento: **15 segundos**.
3. Pagar uma conta no cartão vendo o custo: **20 segundos**.
4. Entender "estou bem?" olhando só o Início: **5 segundos**.
5. Achar o valor da fatura do cartão X: **2 toques**.
6. Em 7 dias de uso, **90% dos lançamentos** sem abrir "mais detalhes".

Se algum desses não passar, a tela é simplificada antes de acrescentar qualquer funcionalidade nova.

## 11. Decisões fechadas

### 11.1 Celular primeiro, com versão de computador
- App instalável no celular (PWA), com a mesma conta e os mesmos dados no computador.
- **Celular:** uma coluna, folha de lançar, gestos de deslizar, atalho na tela inicial.
- **Computador:** duas colunas (resumo à esquerda, detalhe à direita), mais informação por tela e tabelas no detalhe. Lançar abre uma janela com a mesma folha. Atalhos de teclado: `N` novo lançamento, `Enter` salva, `Tab` avança, `Esc` fecha, `Ctrl+Z` desfaz.
- No computador **não há deslizar**: as ações aparecem como ícones na linha ao passar o mouse e num menu "…".
- **Sem internet no celular:** recomendo, em uma segunda etapa da v2.0, guardar o lançamento no aparelho e enviar quando voltar a conexão, com aviso "pendente de envio". Só lançamento novo funciona offline. Edição e exclusão ficam para quando houver conexão, para evitar conflito entre aparelhos. Se preferir simplificar, a v2.0 pode exigir conexão.

### 11.2 Categorias de fábrica (recomendação aprovada: "o que você achar recomendado")
Despesas, com a marca de essencial já definida (editável):

| Categoria | Essencial |
|---|---|
| Moradia (aluguel, financiamento, condomínio, IPTU) | sim |
| Contas da casa (luz, água, gás, internet, celular) | sim |
| Mercado | sim |
| Transporte (combustível, transporte público, aplicativo) | sim |
| Saúde | sim |
| Educação | sim |
| Dívidas e parcelas | sim |
| Restaurante e delivery | não |
| Lazer | não |
| Assinaturas | não |
| Compras pessoais | não |
| Outros | não |

Categorias **do sistema** (protegidas, não podem ser apagadas): **Juros e taxas** (recebe o custo financeiro de pagar conta no cartão e o excedente) e **Sem categoria**.
Entradas: Salário, Extras, Reembolso, Benefícios (13º, FGTS, restituição).
O usuário renomeia, cria e muda a marca de essencial. As subcategorias ficam para depois, para não complicar o início.
Vantagem de manter poucas: a sugestão automática acerta mais e a lista de botões na folha de lançar cabe sem rolar.

### 11.3 Cartão padrão do lançamento (recomendação aprovada)
- **Padrão: o último cartão usado**, porque é o mais rápido.
- **Exceção que protege você:** se esse cartão já está **no excedente** ou com **90% ou mais do limite comprometido** (percentual configurável), o app marca como padrão o cartão com **mais limite livre dentro do limite** e mostra uma linha pequena: "Cartão X está no limite. Usando Cartão Y." O usuário troca com um toque.
- Se **todos** estiverem no limite, o app não escolhe sozinho: a folha pede que o usuário escolha e mostra o custo do excedente.
- O usuário também pode **fixar** um cartão favorito nas configurações, que vence a regra do último usado (mas continua valendo a exceção do limite).

### 11.4 Lançar sem categoria, com aviso
- Pode salvar sem categoria. O lançamento fica em **Sem categoria**, mas **conta nos totais**.
- **Aviso:** no bloco "Atenção" do Início e no sino: "N lançamentos sem categoria. Classificar". Aparece uma vez por dia no máximo e some quando zera. Não bloqueia nada e não manda e-mail.
- **Tela "Classificar":** lista dos lançamentos sem categoria, cada um com a **sugestão** do app (pelo título ou histórico). Deslizar ou tocar em **aceitar** classifica. Há "aceitar todas as sugestões" e "escolher outra".
- **Efeito na análise:** lançamentos sem categoria entram nos totais, mas **não** entram na conta de essenciais do painel de saúde. O painel mostra "X% dos gastos sem categoria reduzem a precisão desta análise" quando passar de um limite (por exemplo, 10%).

### 11.5 Deslizar para pagar
- **Celular:** deslizar para a direita **paga** a conta com valor e data padrão (hoje) e mostra **Desfazer** por 5 segundos. Deslizar para a esquerda abre **adiar, editar e excluir**.
- **Pagar no cartão** não é um gesto, porque exige escolher cartão e informar o total cobrado. Fica no botão **Pagar** da linha ("paguei normal" ou "paguei no cartão") e no menu "…".
- **Proteções contra deslize sem querer:** exige arrastar mais da metade da linha, a linha muda de cor ao passar do ponto de ativação, e o desfazer aparece sempre.
- **Acessibilidade:** toda ação do gesto existe também num menu "…" visível, para quem não usa gestos.
- Em conta de **valor estimado** (luz, água), o gesto de pagar pergunta o valor real em vez de assumir o estimado.

## 12. Perguntas que ainda ficam abertas

1. **Offline no celular:** quer a fila de lançamentos sem internet na v2.0, ou só depois?
2. **Atalhos de teclado no computador:** os atalhos acima servem, ou prefere outros?
3. **Lembrete diário de lançar:** quer um lembrete dentro do app no fim do dia ("lançou seus gastos de hoje?"), ou nenhum?
