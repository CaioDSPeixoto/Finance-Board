# Consolidação das fases 1.2 a 3.3

Esta entrega trata os achados da [revisão anterior](revisao-fases-1-a-3.md). A aplicação foi validada em ambiente local descartável. Nenhuma alteração foi aplicada à produção durante a validação.

## 1.2 — Integridade

A data efetiva da compra, do pagamento, do recebimento ou do estorno deve ser igual ou anterior a hoje no fuso da família. A verificação acontece dentro da transação, antes dos efeitos financeiros. Um estorno também precisa respeitar a data original. Um vencimento futuro continua válido em aberto, assim como uma liquidação antecipada feita hoje. Não há correção retroativa automática de dados antigos.

## 2.2 — Planejamento

Planejar considera o mês atual e os onze seguintes. O saldo disponível exclui reservas. O valor livre desconta obrigações pendentes, inclusive atrasadas, sem antecipar entradas. O saldo projetado contempla receitas em aberto. Compras entram pela fatura e a parte paga no crédito é removida do lançamento de origem.

Início, Planejar, metas e exportação compartilham as previsões das assinaturas. A data de cobrança é convertida em fechamento e vencimento. O mês sem o dia contratado usa seu último dia e preserva o dia original nos meses seguintes.

O Planejar e o JSON calculam ocorrências de fixos ainda fora da janela materializada e reservas projetadas de metas. Essas estimativas não pagam contas nem movimentam dinheiro. Fixos pausados, encerrados ou excluídos não geram novas ocorrências fora de vigência. O leitor obtém uma projeção sem precisar de permissões de gravação. O resumo de compromissos efetivos continua separado das estimativas.

## 2.3 — Cartões

Em Menu → Cartões → cartão → Compras, parcelas e assinaturas, consulte a estimativa de liberação por fatura no horizonte do plano e as parcelas por vencimento. Uma parcela leva ao mês de fechamento correto. Quando houver rolagem ou falta de informação, o sistema não atribui arbitrariamente a uma compra o pagamento parcial da fatura.

Cadastrar assinatura exige fixos e comprar. Confirmar exige comprar. Pular, pausar, retomar, alterar valor e encerrar exigem editarFixos. A retomada considera o próximo dia contratado a partir de hoje, preservando cobranças futuras já avançadas. Pausar não cancela o contrato com o fornecedor. Competências atrasadas continuam identificadas para confirmação ou descarte individual. A previsão mensal não inclui dívida retroativa presumida.

Excluir a última compra confirmada pelo dono restaura a competência na assinatura ainda ativa. Se houver competências posteriores, a operação é recusada para impedir duplicidade. Faturas com pagamento exigem estorno prévio. O histórico da assinatura usa as páginas do histórico financeiro da família.

## 2.4 — Metas e exportação

O alvo mensal da meta e a sugestão adicional são apresentados separadamente. O cálculo limita o total sugerido pela folga do mês e pelo caixa disponível após pendências, sem usar dinheiro reservado. A prioridade é o menor prazo, com desempate pelo identificador.

No JSON v3, indicadores contém resumos mensais e anuais, valores por categoria, fluxo realizado, saldo retrospectivo estimado, dívida dos cartões, calendário de liberação, custo mensal e anualizado das assinaturas e meses com déficit. Consulte indicadores.dicionario para as bases de cálculo. Saldos iniciais foram considerados constantes na estimativa retrospectiva. As categorias usam a parcela original, enquanto o resumo por vencimento considera o saldo rolado. Não somar essas duas visões.

A geração exige permissão e senha, verifica a versão e registra a operação. O arquivo contém dados legíveis. A geração continua em memória, limitada pelo tamanho de resposta da hospedagem. O reconciliador também verifica duplicidade por assinatura e competência, cobranças simultaneamente previstas e confirmadas, dívida dos cartões e horizonte do planejamento.

## 3.1 — Interface

A dica não reabre automaticamente na mesma tela para o mesmo tipo e título durante a sessão da aba. O balão pausa o fechamento por foco ou ponteiro de forma independente. O guia oculta o balão mesmo se fixado. As descrições financeiras das novas listas usam a proteção visual do aplicativo. Ela não substitui controle de acesso.

## 3.2 — Publicação e custo

1. Incorporar o novo índice composto de lancamentos em firestore.indexes.json, preservando os anteriores. A ordem ascendente é excluidoEm, origem, quitado e vencimento. Há consulta alternativa enquanto o índice ficar indisponível.
2. Publicar primeiro a API e depois o frontend. Atualizar clientes com a PWA antiga.
3. Famílias novas já usam o campo consultarAte das faturas. Nas anteriores, o dono pode abrir Menu → Cartões → Otimizar consultas de faturas e avançar em lotes de até 100 faturas. Cada lote consulta até 101 faturas além dos dados de controle. Não marcar indiceFaturas manualmente. A consulta antiga continua funcionando até concluir. Não executar versões antigas da API que ignorem o campo após a ativação.

O valor consultarAte mantém as faturas em aberto nas consultas mesmo depois do vencimento. O campo é atualizado na mesma transação dos totais e não contém o saldo. Para uma família com um cartão, uma fatura por mês e apenas a atual em aberto, a medição local comparou a leitura anterior e a otimizada.

| Meses | Início | Planejar | Notificações | Cartões |
| --- | --- | --- | --- | --- |
| 1 | 4 → 4 | 4 → 4 | 22 → 22 | 2 → 2 |
| 12 | 15 → 4 | 15 → 7 | 33 → 22 | 13 → 2 |
| 36 | 39 → 4 | 39 → 7 | 57 → 22 | 37 → 2 |

São documentos processados pelo leitor da aplicação, estimados pelo cabeçalho X-Documentos-Estimados. Não correspondem a leituras faturadas. Uma dívida aberta de 40 meses continuou representada no saldo e no limite. O custo depende do número de faturas abertas, cartões e demais registros.

## 3.3 — Evidências locais

Com os emuladores de [Fase 1](fase-1.md) ativos, executar da raiz em ambiente descartável.

    node apps/api/scripts/conferencia-local.mjs
    node apps/api/scripts/conferencia-local.mjs --volume

Os roteiros criam famílias próprias no projeto demo-finance-board. O primeiro simula a virada de mês removendo uma ocorrência fictícia criada no próprio cenário. Verifica autorização, bloqueio de datas futuras, pagamento parcial e estorno, virada de janeiro para fevereiro e março, exclusão de cobrança, pausa, retomada, alteração de valor, exportação, reconciliação e recuperação. O segundo compara a consulta em diferentes volumes e mede o JSON.

A conferência no navegador local incluiu largura de 360 px e desktop de 1280 px. Início e Planejar mostraram R$ 145 de despesas. Pausar a assinatura reduziu a previsão para R$ 120. A parcela 4/5 abriu a fatura de janeiro. O passeio chegou à oitava etapa. Após corrigir uma sobreposição, o destaque do saldo ficou livre mesmo com a dica fixada e Escape retornou ao Menu.

Limites da validação incluem aparelhos físicos, leitor de tela, configuração de índices hospedados, custo real do Firebase, entrega real de e-mail e histórico de grande volume além da amostra. Não foram executados testes unitários.
