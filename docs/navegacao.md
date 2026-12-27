# Navegação e primeiros passos

A barra principal mantém Início, Lançamentos, Planejar e Menu. Os três primeiros cobrem a rotina de consulta e o botão de lançamento continua disponível conforme as permissões.

## Como começar

1. Conferir a conta padrão ou criar uma conta com o saldo inicial.
2. Registrar o próximo movimento sem repetir valores já incluídos no saldo. Quem não pode lançar recebe um link para consulta.
3. Abrir Planejar e revisar a previsão mensal.

O Início usa o resumo já carregado como sinal de pouco movimento. Os passos aparecem com valores visíveis, apenas a conta padrão, sem entradas ou saídas no mês e sem próximos vencimentos nem faturas a pagar. Isso pode incluir uma família antiga em mês vazio. A dispensa é local por usuário e família. O Menu sempre permite rever as instruções. O Guia da Caju oferece um passeio separado.

## Critérios do Menu

- Dia a dia reúne Contas, Cartões e Contas fixas.
- Estratégia e objetivos reúne Metas e Saúde financeira. O seletor usa os mesmos nomes e endereços que os links de planejamento, radar e conquistas.
- Extras opcionais inclui importação, conquistas e exportação conforme as permissões. Família e configurações reúne membros, preferências e convite para o aplicativo. Os resumos mostram o conteúdo sem exigir abertura.
- Administração permanece identificada e separada. A busca respeita os mesmos critérios de visibilidade e a API continua responsável pela autorização.
- A busca consulta apenas os nomes, descrições e termos locais. Ignora acentos e caixa e dá prioridade ao título. Ao criar uma ferramenta de análise, atualizar textos/ferramentas.ts e a tela de destino.

## Conferência local

Família fictícia nos emuladores. Em 360 px, conferidos o primeiro acesso, o atalho de lançamento, a dispensa, as buscas por tarefa, a abertura de Orçamentos e a troca para Simulador. Em 1280 px, revisados os grupos e os atalhos recolhidos. Em 320 px, verificados destaques do guia em Saldo, Contas e Metas e o retorno ao Menu. O passeio foi encerrado no sexto passo. Não houve validação visual com perfil de leitor.

## Cartão e fatura já existente

Em Menu, abra Cartões, escolha o cartão e mude o mês de fechamento pelas setas. Confira a data de vencimento indicada. Para cada mês, use Registrar fatura ou Completar fatura. Informe o saldo em aberto do banco, já descontados os pagamentos. O aplicativo adiciona somente a diferença positiva entre o banco e o saldo em aberto registrado. Se o valor for inferior, revise as compras e baixas. Uma fatura quitada não pode ser reaberta por esse formulário.

Quando houver limite usado anterior, confirme se a diferença já está incluída nele. Essa vinculação exige as permissões de compra e edição de cartões. Se só uma parte estiver incluída, registre primeiro o saldo parcial que utiliza o limite anterior e depois complete até o valor do banco. Uma compra nova e uma assinatura têm controles próprios. O saldo consolidado é um único item sem detalhes por estabelecimento. Não lançar depois as mesmas compras individualmente.

Salvar abre Lançamentos no mês do vencimento, com o filtro de faturas. O item fica vinculado ao cartão. Não é criada outra despesa avulsa. Pagar fatura continua sendo a ação que debita a conta e libera o limite.

Publicar a API antes da interface para que o campo opcional saldoFaturaEsperadoCentavos seja validado na transação de compra. A operação reutiliza o registro de uma parcela, a conferência de permissões e a chave de idempotência. Nenhum índice adicional. A conferência nos emuladores validou fechamento em dezembro, vencimento em janeiro, aproveitamento de R$ 150 do saldo anterior, complemento de R$ 35, reenvio idempotente e recusa de saldo desatualizado. O resultado foi uma fatura de R$ 185 e R$ 185 de limite utilizado.

O botão Entrada ou gasto fica no Início, em Lançamentos e em Planejar. As telas de cartões, contas, metas e contas fixas usam ações próprias.
Na tela emulada de 360 px, uma fatura com fechamento em janeiro e vencimento em 05/02 abriu fevereiro com o filtro de faturas. O complemento de R$ 150 para R$ 185 manteve uma única fatura e deixou R$ 815 disponíveis no cartão de R$ 1.000. Repetir o total desativou o envio. Após a conferência, o nome do cartão passou a permitir quebra de linha.
