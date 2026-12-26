# Estabilização das fases 1.1 e 2.1

Consulte também a [consolidação de 1.2 a 3.3](consolidacao-1-2-a-3-3.md).

## Preparação para publicar

1. Confira a configuração de recuperação em [Fase 1](fase-1.md). Um link válido é consumido na verificação do e-mail. Se o dado de recuperação estiver incorreto, solicite outro link. O limite por e-mail é de três solicitações e três tentativas de recuperação por hora.
2. Compare [firestore.indexes.json](../firestore.indexes.json) com os índices do ambiente e incorpore os novos sem remover os existentes. Aguarde a criação antes de atualizar a API. A configuração firebase.local.json é exclusiva dos emuladores.
3. Publique API e interface na mesma janela, com a API primeiro. Clientes antigos precisam atualizar a página. A edição de lançamento exige a revisão retornada pela listagem e o pagamento de fatura exige o saldo em aberto esperado. Conflitos retornam HTTP 409.
4. Confira as novas permissões por membro. O dono recebe todas. Os demais precisam de autorização explícita para resgate, ajuste, estorno de transferência, restauração, conferência e tetos.

## Onde encontrar

- Planejar → Planejamento de 12 meses. O valor livre desconta despesas, faturas e metas pendentes até o fim do mês, inclusive atrasadas, sem antecipar receitas. O saldo projetado considera as entradas em aberto. O comprometimento divide despesas por receitas do mês. A variação compara despesas com o mês anterior. A projeção inclui assinaturas e estimativas de fixos e metas ainda sem lançamento. A comparação de recorrência considera contas fixas correspondentes em dois meses consecutivos.
- No mesmo painel, abra Tetos mensais de crédito. O total usa faturas por mês de vencimento. O percentual de alerta começa em 80% e é configurável. Zero no teto desativa o aviso. O teto gera alertas no painel e nas notificações habilitadas, sem impedir uma compra.
- Contas → Extrato e movimentações. Selecione conta e mês. Transferências comuns podem ser estornadas uma vez por movimento inverso. O resgate sai de uma reserva para uma conta comum até o saldo existente. Ajustes têm justificativa e alteram o saldo diretamente, sem se tornarem receita ou despesa. A exclusão de conta migra referências e saldo na mesma transação. Uma conta grande demais para a transação exigirá tratamento específico.
- Lançamentos → Histórico. As páginas têm 25 eventos. Filtros de data, membro, operação e conta atuam nas páginas carregadas. Os detalhes mostram campos disponíveis no registro original. Exportações aparecem como operação própria. A lixeira permite restaurar lançamentos avulsos excluídos a partir desta versão. Não restaura parcelas de cartão nem ocorrências controladas por metas ou contas fixas.
- Cartão → Conferir fatura. O registro preserva o total do sistema, o valor informado e a diferença. Para consultar, filtre o histórico pela ação de conferir. A prévia de uma compra mostra o limite previsto e as parcelas por vencimento. O percentual exibido para pagamento no cartão é o acréscimo total sobre o saldo financiado.

## Validação isolada

Inicie Auth e Firestore com o comando de emuladores em [Fase 1](fase-1.md). Com ambos em execução, na raiz do projeto execute

    node apps/api/scripts/conferencia-local.mjs

O roteiro usa a API local em memória, o projeto demo-finance-board, duas contas fictícias, segredos descartáveis e uma exportação temporária. Exercita concessão e revogação de permissões, duplicidade, conflito de revisão e fatura, movimentações, migração de conta, reserva, histórico, planejamento, exportação, reconciliação e recuperação por link. Não use bancos reais. Encerre os emuladores sem exportar seus dados. A validação não cobre a experiência visual em navegador, a entrega real de e-mail ou índices de produção.

## Consumo

O cabeçalho X-Documentos-Estimados conta snapshots distintos entregues a lerDocumento dentro da requisição. MONITORAR_LEITURAS=1 registra o método, o padrão da rota e essa contagem no log da API sem gravar no Firestore. O contador não mede faturamento. Ele omite consultas vazias, índices, leituras diretas sem esse auxiliar e outras operações do SDK. Consultas concorrentes de pendências podem compartilhar snapshots na mesma instância. As telas de extrato, projeção e auditoria só consultam ao abrir. O cálculo de limite ainda lê o histórico de faturas, e o custo de exportação cresce com o volume da família.
