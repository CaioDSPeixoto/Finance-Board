# Auditoria e estabilização · 1.8.10

Revisão de 30/12/2026. Dados fictícios, Edge local, Auth e Firestore emulados. Nenhum teste unitário ou envio externo. As validações são amostrais.

## Critérios financeiros

- O saldo livre atual desconta despesas em aberto, atrasos, assinaturas, faturas e aportes pendentes. O saldo livre de um mês futuro desconta também os compromissos dos meses intermediários, sem antecipar entradas.
- A projeção no resumo, no Planejar, no simulador e no planejamento exportado só soma entradas em aberto com vencimento a partir da data local da família. O valor por competência continua no histórico. Uma baixa parcial soma apenas o recebido ao saldo da conta. O simulador ainda avalia o fechamento mensal, sem garantir disponibilidade no dia de cada parcela.
- Meses anteriores mostram fluxo realizado e lançamentos por vencimento. O horizonte de previsão é o atual e mais 11 meses. Ao lançar em outro mês, a data inicial é o dia 1, editável.

## Cenários nos emuladores

| Cenário | Resultado observado |
|---|---|
| Conta com R$ 2.000, despesa vencida de R$ 400, entrada vencida de R$ 800 e R$ 500 previstos para hoje | R$ 1.600 livres e R$ 2.100 previstos no resumo e no plano |
| Receber R$ 200 dos R$ 800 atrasados e estornar | Livre passou para R$ 1.800 e retornou a R$ 1.600. Projeção passou a R$ 2.300 e retornou a R$ 2.100 |
| Janeiro com R$ 150 a pagar | R$ 1.450 sem depender de receitas e R$ 1.950 projetados |
| Cartão de R$ 3.000, compra de R$ 1.200 em três parcelas | Limite livre R$ 1.800. Antecipar ou pagar parcialmente R$ 100 liberou R$ 100. Quitar R$ 400 liberou R$ 400. Cada estorno restaurou caixa e limite. Excluir a compra após os estornos devolveu R$ 3.000 livres |
| Recorrência mensal de R$ 100 no dia 31 a partir de janeiro | Projetada em janeiro e fevereiro. A API aceitou 29/02/2028 e recusou 29/02/2027 |
| Leitor, dono, sessão ausente e outra família | Acesso pendente recebeu 403. Depois da liberação, o leitor consultou o resumo, sem criar contas, exportar ou acessar a administração. Outra família retornou 404. Sessão ausente e senha de exportação incorreta retornaram 401 |
| Push em modo simulado | Ativação, teste e desativação sem chamada externa. Entrega pelo Android depende de validação em aparelho físico |

## Interface, segurança e custo

Amostras em 390 × 844 e 1366 × 844. A seleção mensal reaproveita o plano. Na sequência dezembro → janeiro → dezembro → janeiro houve uma chamada ao plano. O resumo fica desabilitado fora do mês atual. A versão da família continua consultada a cada 90 segundos em primeiro plano (até cerca de 40 ciclos por hora de uso contínuo, além de foco e abertura). A conferência da data é local e invalida as consultas financeiras ao detectar mudança de dia. Chamadas HTTP não equivalem a leituras de documentos. Não houve medição de faturamento real.

Revisão estática de autorização por família, cookies, limites de tentativas de recuperação, acesso a chamados e validação de anexos. O JPEG tem limites de tamanho e checagem de marcadores. Isso não comprova decodificação integral. Não foram exercitados envio de e-mail de recuperação, instalação do APK, troca real de dia ou atualização com formulário aberto. Sem novos índices ou migração de dados.
