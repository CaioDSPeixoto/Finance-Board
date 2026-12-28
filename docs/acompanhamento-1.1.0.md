# Versão 1.1.0 · Início do acompanhamento

## Começar em janeiro

1. O dono abre Menu → Configurar família → Início do acompanhamento.
2. Seleciona 01/01/2027 ou usa Início do próximo mês em dezembro. Em Revisar saldos e pendências, informa o saldo de cada conta antes da primeira movimentação da data. Pode marcar saldo negativo. Metas e reservas continuam separadas.
3. Deixa marcadas as pendências anteriores que ainda precisa pagar ou receber. Na primeira revisão todas vêm marcadas por segurança. Desmarcar todas ignora essas pendências na visão do acompanhamento. Confira as faturas seguintes e o resumo antes de confirmar.
4. Uma data futura mantém a visão atual até o dia escolhido, no fuso da família. Os saldos agendados ficam fixos. Confira os valores na virada, sobretudo se houve movimentação depois da configuração. Reabra a revisão para alterá-los.
5. Para desfazer, use Revisar saldos e pendências → Restaurar histórico completo → Confirmar restauração. A visão original inclui as operações registradas desde então.

A mudança vale para todos os membros. Os lançamentos de dezembro continuam acessíveis por mês. Ignorar uma cobrança não a paga nem libera crédito. O limite permanece vinculado à dívida real. Uma compra de dezembro em três parcelas com vencimentos em janeiro, fevereiro e março permanece nas três faturas.

## Rendas extras e navegação

Em Entrada ou gasto → Entrada, escolha 13º salário, 13º · 1ª parcela, 13º · 2ª parcela ou PPR. Informe o valor líquido, a data e a conta. Para duas parcelas, registre cada uma com sua data e valor. Evite registrar também o total. Se o valor já entrou na conta, marque Já recebi e confira Recebido em. A data efetiva orienta o caixa, inclusive para recebimentos anteriores ao início. O atalho de 13º usa Salário e o de PPR usa Extras. São lançamentos avulsos editáveis.

A projeção fica em Planejar. Primeiros passos substitui Configurar com a Caju. O menu mantém Família e configurações aberto. No desktop há uma entrada lateral para Configurações. Extratos bancários continuam em Extras opcionais. Faturas passam por Cartões → Importar fatura. Se houver um só cartão ativo ou o nome do arquivo corresponder a um único nome ou emissor, confira a sugestão. Havendo ambiguidade, escolha manualmente. Confira fechamento, sinal e linhas antes de confirmar.

## Implementação

GET e POST em /api/familias/{familiaId}/acompanhamento exigem o papel de dono. A gravação usa versão da família, chave de idempotência, validação dos IDs e transação com registro histórico. Configuração nula restaura a visão anterior. A data e as referências das pendências ficam disponíveis para os avisos. O campo saldosDeAbertura é cifrado com a chave da família. Não são necessários novos índices compostos ou migração em lote.

A partir da data, o saldo das contas configuradas soma abertura e movimentos efetivos desde o início do dia, incluindo pagamentos, estornos, transferências e ajustes. Os acumuladores originais são mantidos. A consulta tem custo proporcional aos movimentos desde a data nas três coleções. Em famílias de grande volume, medir as leituras antes de ampliar o uso. Contas criadas posteriormente seguem seu saldo cadastrado.

Os indicadores usam vencimento e o fluxo usa data efetiva. Planejamento, Início e notificações preservam as pendências selecionadas. A exportação mantém os registros brutos e inclui o campo acompanhamento com data, situação, referências e saldos de abertura. As referências usam l para lançamento e f para fatura. Histórico, limites e compromissos futuros permanecem disponíveis.

## Validação local

Auth e Firestore emulados no projeto demo-finance-board, sem testes unitários. Edge com tráfego do app restrito a localhost, 390 × 844 e 1366 × 844. Conferidos o Início, o menu, a revisão de saldos e pendências, o resumo, a restauração, Cartões e a sugestão com CSV fictício. Sem rolagem horizontal nessas telas. Registrados pelo formulário um PPR e a primeira parcela de 13º em datas diferentes, com respostas HTTP 201.

Simulação da virada com relógio financeiro da API local e do navegador em 01/01/2027. O agendamento preservou R$ 4.690 em dezembro. Na virada, R$ 5.000 de abertura menos a parcela de R$ 100 com vencimento em 07/01 resultaram em R$ 4.900 livres. A pendência antiga desmarcada ficou fora do Início e do sino. A compra de dezembro foi mantida nas faturas de janeiro, fevereiro e março. Um PPR de R$ 500 elevou o saldo para R$ 5.500 e o ajuste de menos R$ 100 deixou R$ 5.400. Restaurar retornou R$ 5.090, incluindo os movimentos de janeiro. Uma gravação com versão antiga foi recusada com HTTP 409.

Também conferida uma data de início no meio do mês, com alternância entre zero e uma pendência vencida e exclusão dos pagamentos anteriores na análise. TypeScript da API e web, contrato, consistência da versão e build PWA verificados. Não houve envio de push externo.
