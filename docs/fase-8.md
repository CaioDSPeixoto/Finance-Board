# Fase 8 — Saúde financeira

## 8.1 Diagnóstico

Em Saúde financeira, abra a nota. Cada parcela vale de 0 a 20, arredondada e limitada ao intervalo. Multiplique 20 por cada razão disponível.

- Sobra prevista / entradas previstas do mês.
- Sobra por vencimento / entradas no mês anterior. Mede capacidade, não depósitos reais.
- 1 menos crédito usado / entradas previstas. Não inclui empréstimos externos.
- Reservas / três vezes a média de gastos dos dois meses anteriores com registros. Selecionar uma conta simula a substituição da reserva.
- Fração de obrigações vencidas já regularizadas nos três meses consultados. Exclui metas, compras já representadas pela fatura e itens sem saldo em aberto conhecido. Rolagem e pagamentos parciais contam como pendência. Não distingue pagamento tardio de pontual.

A média dos pontos disponíveis vezes cinco exige renda e três critérios. Referências educativas internas, sem previsão de crédito ou recomendação de investimento. A API calcula regularidade com os documentos da análise existente.

## 8.2 Simulador

O simulador compara à vista, cartão e adiamento. Busca de zero a onze meses, exigindo todas as parcelas no horizonte e nenhum fechamento negativo. Hoje exige limite suficiente no cartão ou dinheiro livre após compromissos à vista. Não presume limite futuro nem garante liquidez diária. Usa preço total com juros e distribui centavos nas primeiras parcelas. Não cria lançamentos.

## 8.3 Orçamentos

A sugestão preenche o campo pela média de gastos positivos da categoria nos dois meses anteriores encerrados disponíveis. Salvar exige confirmação pelo botão existente e permissão de tetos. Mostra restante ou excesso e alertas em 50%, 80%, 100% e extrapolação pelo ritmo diário. Valores por vencimento, não extrato bancário.

## 8.4 Radar

Critérios de triagem internos. Primeiro mês negativo, faturas de pelo menos 40% da renda positiva, pico de três ou mais compras parceladas distintas em aberto e aumentos de despesas fixas sobre o mês anterior. No Início, ao informar o recebimento, a simulação subtrai compromissos em ordem até a data inclusive e indica a primeira insuficiência sem antecipar receitas.

## 8.5 Sugestões da Caju

A leitura contextual em Saúde financeira usa o plano e a análise atuais. Prioriza déficits e excesso projetado em reais, depois altas por categoria, fim de parcelas e assinaturas. Fica recolhida, sem sobreposição ou push. Silenciar até amanhã grava apenas o dia no navegador por usuário e família. Rever desfaz a pausa. Sem provedor externo.

## 8.6 Fechamento mensal

Relatórios abre no último mês encerrado pelo fuso da família. A seleção de mês e ano continua disponível. A geração ocorre ao consultar, sem tarefa agendada, e reflete correções retroativas. Entradas e despesas por vencimento são separadas da variação efetiva em contas. O comparativo exclui meses sem base. As categorias e sugestões usam os mesmos totais da análise.

A seção expansível carrega metas e posição líquida atuais sob demanda. Não existem fotografias históricas de bens, limites e metas. Por isso a evolução histórica cobre fluxos de contas, não o patrimônio líquido completo. Os arquivos de exportação existentes mantêm o formato anterior.

## Validação e entrega

- Ambiente demo-finance-board, Auth 127.0.0.1:9099 e Firestore 127.0.0.1:8080. Executar node scripts/conferencia-local.mjs em apps/api com os emuladores ativos. A primeira execução revelou que o documento armazena o total pago, enquanto o saldo em aberto é calculado. Depois da correção a conferência integrada passou, incluindo a obrigação parcialmente paga.
- Navegador local com dois meses fictícios. Renda de R$ 3.000, gastos de R$ 250 e R$ 400, sem reservas nem pagamentos. Nota de 55/100, média sugerida de R$ 250, excesso de R$ 50 sobre teto de R$ 350, fechamento anterior com sobra por vencimento de R$ 2.750 e posição atual zerada. Radar aberto e pausa da Caju mantida ao reabrir. Em 360 × 780 conferimos a nota e simulamos R$ 300 à vista com caixa insuficiente hoje e adiamento para janeiro.
- Verificação parcial da interface. Sem simular todas as combinações de cartões, históricos e permissões no navegador. TypeScript da API e web e build Vite concluídos. Aviso de pacote acima de 500 kB. Sem testes unitários, produção ou serviços de IA.
- Publicar a API antes da web. Contrato atualizado, sem migração ou índices novos. O fechamento é recalculado ao abrir. A evolução acumulada considera até três meses com registros, sem inventar saldo inicial. Orçamento futuro pode consultar também a análise atual para obter a média, com reaproveitamento do cache.
