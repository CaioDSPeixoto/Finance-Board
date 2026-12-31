# 1.10.8 — Atualização após pagamento antecipado

Em Cartões, abra o cartão e escolha Atualizar fatura. Confira o vencimento do arquivo, selecione só as compras novas e revise o saldo previsto. Se o pagamento ainda não estiver no aplicativo, use Conciliar pagamentos depois de importar as compras e confirme a conta de origem. Use Pagar restante apenas quando houver outro pagamento.

A API mantém o pagamento registrado e aceita compras de um lote no primeiro fechamento com saldo esperado igual ao atual, inclusive zero. Continua bloqueando crédito excedente, saldo transferido e parcelas futuras em ciclos pagos. Não distribua saldo anterior sobre fatura paga. A reversão de lotes em ciclos pagos continua restrita.

A Caju soma compras de data posterior ao último pagamento válido. Exclui o próprio dia e parcelas posteriores à primeira. É uma referência temporal. A quitação é por fatura, sem atribuição bancária a itens específicos. Pagamentos são comparados por data e valor. Créditos, descontos e estornos exigem conferência e não geram baixas automáticas.

## Simulação Nubank

Dados fictícios em Auth e Firestore locais, sem testes unitários. Fechamento em 28/12/2026 e vencimento em 07/01/2027.

| Evento | Total | Pago | Aberto | Limite livre |
| --- | ---: | ---: | ---: | ---: |
| Compra de 10/12 paga em 20/12 | 1.500 | 1.500 | 0 | 5.000 |
| PDF com mais 200 em 23/12 e 150 em 26/12 | 1.850 | 1.500 | 350 | 4.650 |
| Antecipação de 100 | 1.850 | 1.600 | 250 | 4.750 |
| Quitação de 250 | 1.850 | 1.850 | 0 | 5.000 |

Reabrir o PDF bloqueou a seleção das três compras existentes. Revisão visual no Edge em 390 × 844 e 1366 × 768 da importação, do saldo restante e da quitação, sem rolagem horizontal. Compilação TypeScript e build web concluídos. O módulo de PDF carregado sob demanda ultrapassa o aviso de 500 kB do Vite.

A prévia dos arquivos CSV e OFX sintéticos reconheceu as três compras e os três pagamentos existentes em cada formato. Um desconto de R$ 5 ficou separado para conferência.
