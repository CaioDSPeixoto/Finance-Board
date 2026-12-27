# Fase 9 — Importação e conciliação

Em Menu, abra Importar extrato ou fatura. Para contas, o fluxo existente exige lançar e pagar, compara o extrato com os lançamentos e permite registrar ou conciliar. Para cartões, é necessária a permissão de comprar. Quando há apenas uma opção permitida, ela já vem selecionada. A revisão exige valores visíveis.

## Fatura de cartão

1. Selecione um arquivo CSV ou OFX de até 1 MB e 500 linhas de movimentos, ou cole um CSV. Use uma única fatura em reais. O navegador lê UTF-8 ou Windows-1252 e envia apenas as compras confirmadas.
2. Confira cartão e mês do fechamento. Em CSV informe o sinal das compras. O OFX de cartão exige CCSTMTRS e considera débitos negativos. O extrato bancário usa STMTRS.
3. Selecione as compras, confira o total e o novo saldo. Use a página do cartão para pagamentos e para cadastrar parcelamentos completos. Uma parcela importada entra como compra individual no fechamento indicado e não cria parcelas futuras.
4. Confirme apenas após verificar se valores consolidados já lançados incluem essas compras. Um fechamento com pagamento, saldo transferido ou aberto negativo bloqueia a importação.

## Conciliação

A revisão bloqueia datas futuras ou posteriores ao fechamento, sinais opostos, descrições comuns de pagamentos e estornos, repetições de FITID no arquivo e coincidências de data, valor e descrição normalizada. Compras de mesmo valor na fatura exigem revisão individual. O arquivo pode conter duas compras legítimas idênticas. Nesse caso, confira e lance a segunda manualmente. Descrições diferentes, outros fechamentos e saldos consolidados impedem identificação segura. A conferência humana continua necessária.

Cada compra usa a rota existente com chave de idempotência por linha e saldo em aberto esperado. Uma falha interrompe a sequência e preserva as compras concluídas. Confira o saldo antes de retomar. O custo de gravação cresce por compra. Não há nova coleção, índice ou armazenamento do arquivo.

## Validação local

Auth e Firestore do projeto demo-finance-board. TypeScript da API e web, build Vite e conferência integrada em apps/api/scripts/conferencia-local.mjs concluídos. O cenário OFX de cartão de R$ 35 conferiu reenvio idempotente e rejeição de saldo desatualizado. A conferência bancária CSV e OFX também passou.

No navegador, um CSV colado com Loja de R$ 32,90 repetida, Cinema de R$ 20 e pagamento de R$ 100 resultou em duas compras e R$ 52,90 em aberto. A segunda leitura bloqueou todas as linhas. A validação não cobre particularidades de todos os emissores. Sem testes unitários ou acesso à produção.

## Compatibilidade com Nubank

CSV com date,title,amount aceita valores entre aspas com vírgula decimal e espaço após o sinal, como "- 10,50". Escolha compras positivas nesse formato. No OFX de cartão, compras negativas correspondem a despesas e créditos positivos ficam fora da importação.

A revisão mostra o saldo contábil LEDGERBAL/BALAMT, quando reconhecido. Para saldo não positivo, compara o valor devedor absoluto com o aberto previsto após a seleção. A diferença é informativa. Pagamentos no período podem pertencer a outra fatura. Não aplicar automaticamente nem usar pagamento parcial para simular antecipação, pois o fluxo parcial transfere o restante para o mês seguinte.

Validação com formatos equivalentes, apenas local. Comparados data, título e valor após inversão de sinal. Compras recebidas pela API de demonstração com descrições substituídas, conferência do limite utilizado e da segunda leitura nos dois formatos. Sem arquivos reais, identificadores ou valores pessoais no repositório.
