# Auditoria financeira da 1.8.0

Base d113f10. Correções incluídas na versão 1.8.1. Validação com Auth e Firestore emulados, API local, Edge e famílias fictícias. Nenhum teste unitário, serviço de produção ou arquivo bancário real.

## Resultados das correções

- **Teto de crédito.** Uma compra de R$ 300 em três parcelas ocupou R$ 300 do limite. A antecipação de R$ 30 e o pagamento parcial de R$ 20 liberaram R$ 50. O restante de R$ 50 passou à segunda fatura. Antes, o teto contabilizava R$ 100, R$ 150 e R$ 100. Agora contabiliza R$ 50, R$ 150 e R$ 100, como o Planejador. O aviso de teto segue a mesma regra.
- **Simulador.** A busca antiga podia descartar uma compra de R$ 850 com teto geral de R$ 490 e R$ 100 já previstos no segundo mês. Metade e extremos falhavam. O simulador encontrou R$ 460 em janeiro e R$ 390 em fevereiro. Verificado em larguras de 390 e 1366 px, sem rolagem horizontal. Para parcelas dentro do horizonte, deslocar o mesmo número de centavos de cada parcela para o cartão de vencimento posterior preserva os totais dos meses sobrepostos e não piora o saldo acumulado. Verificamos os limites dos meses exclusivos e os restos do arredondamento.
- **Reserva.** A API permitia criar duas reservas na família. Duas criações simultâneas com chaves independentes resultaram em uma reserva e um conflito. Reservas antigas duplicadas ficam preservadas para revisão manual. A reserva encerrada permite nova criação. Metas com prazo recebem prioridade na recomendação. Com R$ 400 livres, a meta de R$ 350 recebia sugestão de R$ 100. Após a correção recebeu R$ 350, inclusive com apenas R$ 370 livres após antecipação.
- **Referência mensal.** A interface distingue os 10% do salário da sugestão limitada ao saldo restante. Salário de R$ 3.000 e alvo de R$ 250 produziram referência de R$ 300 e sugestão de R$ 250. De dois aportes simultâneos de R$ 160, apenas um foi aceito.
- **Exportação.** O registro interno de reserva sem movimento deixou de aparecer nos lançamentos e no índice mensal. Após um aporte de R$ 5 e seu estorno, o arquivo manteve o histórico. O patrimônio ficou em R$ 2.970. O valor livre passou de R$ 20 para R$ 15 e retornou a R$ 20. Início, Planejador e exportação coincidiram nos três estados. Os 12 meses exportados coincidiram com o plano.

## Outros controles revisados

- Reenvio da compra parcelada com novo lote e saldo atualizado foi recusado com compra_repetida. A exportação mostrou uma compra. O cenário exercitou a API de importação com dados sintéticos, sem passar pelos leitores CSV e OFX.
- Dois envios simultâneos com a mesma chave de idempotência retornaram a mesma resposta e somaram apenas R$ 1 ao mês. Alterar o valor mantendo a chave retornou HTTP 409.
- Revisão estática de permissões de cartão e teto, revalidação do membro na transação, origem de gravações, cache de respostas, assinaturas previstas, contas fixas e separação das reservas. Não houve simulação de todas as combinações de perfis, fusos, cortes históricos ou navegadores.
- Verificação de versão, tipagem da API e web, build e diff. Aviso de tamanho de pacote do Vite. O ambiente emulado não comprova índices, cotas ou comportamento da implantação em produção.
