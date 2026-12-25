# Fase 2 — Operações financeiras

## Fluxos disponíveis

- Início mostra o disponível, o reservado em metas e o saldo total. A previsão do mês parte do disponível.
- Contas permite transferir entre duas contas ativas fora das reservas. A permissão transferir é independente. O débito e o crédito são registrados na mesma transação e entram na exportação.
- Lançamentos permite buscar por descrição, observação ou categoria e filtrar por tipo dentro do mês. As faturas aparecem separadamente. O histórico exibe páginas de 25 eventos da família, independentemente do mês.
- Abra um lançamento comum para editar descrição, categoria, valor, conta ou observação. O valor deve cobrir o que já foi pago. A nova conta vale para movimentos futuros.
- Pagamentos e recebimentos parciais estão disponíveis para valores definidos. Para valores estimados, use o fluxo de confirmação do valor real.
- Pagar no cartão exige permissões de pagar e comprar. A operação quita o saldo restante de uma despesa de valor definido. Informe o total cobrado, inclusive taxas, e até 24 parcelas. A saída de dinheiro ocorre no pagamento da fatura. A API verifica se o saldo em aberto mudou desde a abertura do formulário.
- Para desfazer o vínculo, o dono exclui a compra pela fatura. É necessário estornar primeiro os pagamentos das faturas atingidas. Os pagamentos anteriores em dinheiro permanecem.
- Na fatura, a conferência calcula o total informado pelo banco menos o total registrado. A comparação pode ser registrada por quem tem a permissão de conferir faturas. Para distribuir dívida anterior, escolha o mês de fechamento inicial, informe parte ou todo o limite usado no cadastro e selecione as parcelas. A operação exige comprar e editar cartões.

## Publicação e conferência

Atualize a API antes da interface. Versões antigas da API podem interpretar pagamentos vinculados como compras comuns. Consulte [a conferência isolada](estabilizacao.md) antes de publicar.

- Transferir R$ 50 entre contas deve preservar o saldo total e as reservas.
- Em uma despesa de R$ 100, pagar R$ 30 em dinheiro e financiar os R$ 70 restantes por R$ 75 deve resultar em R$ 105 de despesas somadas entre os meses. Excluir a compra deve reabrir R$ 70.
- Distribuir R$ 300 de limite previamente usado em três parcelas deve manter o limite livre inicial. Pagar uma parcela de R$ 100 deve liberar R$ 100.
- Verificar permissões com um membro sem acesso, alterações concorrentes, exportação e reconciliação dos saldos.
