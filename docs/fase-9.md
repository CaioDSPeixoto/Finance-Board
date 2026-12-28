# Fase 9 — Importação e conciliação

Em Menu, abra Importar extrato ou fatura. Para contas, o fluxo existente exige lançar e pagar, compara o extrato com os lançamentos e permite registrar ou conciliar. Para cartões, é necessária a permissão de comprar. Quando há apenas uma opção permitida, ela já vem selecionada. A revisão exige valores visíveis.

## Fatura de cartão

1. Selecione um arquivo CSV ou OFX de até 1 MB e 500 linhas de movimentos, ou cole um CSV. Use uma única fatura em reais. O navegador lê UTF-8 ou Windows-1252 e envia apenas as compras confirmadas.
2. Confira cartão e mês do fechamento. Em CSV informe o sinal das compras. O OFX de cartão exige CCSTMTRS e considera débitos negativos. O extrato bancário usa STMTRS.
3. Selecione as compras, confira o total e o novo saldo. Marque as parcelas futuras desejadas antes de confirmar. Confira os pagamentos separadamente após terminar as compras.
4. Confirme apenas após verificar se valores consolidados já lançados incluem essas compras. Um fechamento com pagamento, saldo transferido ou aberto negativo bloqueia a importação de compras.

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

## 9.2 — Conciliação de pagamentos

Em Importar fatura, termine primeiro as compras. Abra Conciliar pagamentos para comparar linhas de pagamento com as baixas não estornadas da fatura atual e da anterior. A consulta adicional ocorre ao expandir. Mesmo valor e dia bloqueiam novo registro nesses ciclos. A correspondência com a diferença para o saldo devedor OFX é sugestiva. Não há baixa automática.

Escolha a fatura e a conta efetivamente debitada. Verifique se a saída já foi lançada separadamente como despesa bancária. O sistema não une automaticamente uma despesa avulsa ao pagamento. Sem fatura correspondente ou com valor maior que o aberto, deixe a linha de fora. A importação de compras exige comprar e esta etapa exige também faturas. O cartão permite antecipar manualmente com permissão de pagar fatura.

- Antecipar debita a conta, reduz o aberto e libera o limite pelo valor pago. Mantém o restante na fatura, sem juros, crédito de ajuste ou rolagem.
- Quitar na importação exige valor igual ao aberto. A tela manual mantém os ajustes de quitação já existentes.
- Rolar saldo mantém o antigo comportamento de pagamento parcial que transfere o restante.
- A API exige o saldo esperado, reutiliza a proteção contra reenvios e permite estorno com a permissão existente.

## 9.3 — Reconstrução de parcelamentos

A leitura de CSV e OFX reconhece descrições terminadas em Parcela N/T. Exemplo fictício, uma cobrança de R$ 30 identificada como Parcela 2/4 permite incluir mais duas de R$ 30. Somente R$ 30 entram na fatura em revisão. O compromisso total é R$ 90, dos quais R$ 60 são futuros. A primeira parcela não é recriada. Uma última parcela não gera projeção.

1. Selecione a compra. A opção de incluir parcelas indica quantidade, valor unitário e último mês de fechamento.
2. Marque apenas as séries ainda não lançadas. A prévia mostra os fechamentos adicionais e o total que ocupará limite. O vencimento pode ser no mês seguinte, conforme o cartão.
3. A confirmação grava a série na mesma transação da compra, com numeração original, limite de 24 cobranças restantes incluindo a atual e número total de até 120. Se o valor restante superar o máximo da compra, importe só a linha atual. O saldo esperado valida a fatura atual. A reconstrução é interrompida se uma das faturas envolvidas tem pagamento ou rolagem.
4. Sem marcar a opção, registra-se apenas a cobrança atual. Importações anteriores não são convertidas retroativamente. Na releitura, título base, número da parcela e total permitem reconhecer cobranças previstas, mesmo que a data do extrato mude. Divergência de valor exige revisão manual.

As parcelas futuras repetem o valor da linha atual. Descontos, juros e diferenças de centavos podem alterar os valores reais. O importador não busca todas as compras futuras já existentes em outras faturas. Confira séries lançadas manualmente e saldos iniciais para não comprometer o limite em duplicidade.

### Validação e entrega

O contrato OpenAPI e os tipos web incluem o modo antecipacao. Publicar a API antes da interface. Não é necessário migrar documentos ou criar índices. Em ambiente local, iniciar Auth e Firestore do projeto demo-finance-board e executar node scripts/conferencia-local.mjs a partir de apps/api. A conferência inclui reenvio, saldo desatualizado, estorno e uma série fictícia iniciada na segunda parcela.

Na simulação privada, as descrições foram substituídas antes de gravar nos emuladores. Para testar o pagamento anterior, foi criada uma fatura hipotética com o mesmo valor. Isso não prova a destinação do pagamento. A diferença para o saldo OFX foi simulada como antecipação na fatura atual. Comparamos o limite utilizado, a conta debitada, a sequência até o primeiro mês sem parcelas e a releitura dos dois formatos. Os dados da simulação não integram os exemplos do projeto.

### Validação visual das fases 9.2 e 9.3

Navegador local em 360 × 800 e 1366 × 850, com Auth e Firestore emulados e dados fictícios. Sem rolagem horizontal nas telas conferidas. A prévia separou R$ 150 no mês de R$ 300 futuros. Uma compra em 2/5 gerou 3/5, 4/5 e 5/5. Outra em 3/3 não se repetiu. O fechamento após o fim da série mostrou zero.

No celular, a conciliação desabilitou a fatura anterior sem saldo e exigiu conta antes de antecipar R$ 40. O aberto passou a R$ 110 e o pagamento foi reconhecido na revisão. No desktop, nova antecipação manual de R$ 10 deixou R$ 100 em aberto e R$ 400 de limite utilizado incluindo as parcelas futuras. Validação em telas simuladas, sem aparelhos físicos ou testes unitários.
