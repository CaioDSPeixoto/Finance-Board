# Fases 4.6 a 5.6

Acesse Menu → Minha saúde financeira. Os cálculos da fase 5 usam regras no navegador, sem serviços de IA. Não há novas coleções ou índices. A troca de família reinicia os cenários.

## 4.6 — Estabilização local

Com Auth e Firestore no projeto demo-finance-board e a API local, a conferência integrada de apps/api/scripts/conferencia-local.mjs terminou sem divergências. A execução separada com --volume simulou 36 meses. Na primeira e segunda leitura, as estimativas foram 39 e 4 no resumo, 39 e 7 no plano, 57 e 22 nas notificações e 37 e 2 nos cartões. O emulador não confirma faturamento, índices remotos nem implantação.

O XML do Excel trata textos como literais. A impressão repete cabeçalhos e permite quebrar linhas longas. A API conferiu os totais dos dois formatos. A interface confirmou a geração do XML. A abertura do arquivo no Excel e o PDF salvo permanecem sem confirmação.

## Radar da Caju

- 5.1 usa os saldos do Planejar, sem reservas, e desconta a perda acumulada sobre entradas dos meses seguintes. O primeiro saldo negativo indica risco de falta de caixa. Revise meses sem renda cadastrada.
- 5.2 destaca categorias com valor acima dos dois meses anteriores e aumento mínimo de 30% e R$ 20 sobre a média. Considera vencimentos, inclusive compromissos em aberto.
- 5.3 lista assinaturas cadastradas e contas fixas do mês. Ao expandir, consulta três meses de lançamentos. Agrupa despesas avulsas por título normalizado e categoria. Se o maior total mensal estiver até 10% acima do menor nos três meses, sugere recorrência. A hipótese pode incluir compras repetidas e não gera cobrança.
- 5.4 simula redução sobre o maior aumento, depois assinaturas ativas ou despesas do mês. O valor anual pressupõe repetição por 12 meses.

## Dívidas e retrospectiva

5.5 compara maior taxa e menor saldo após pagar os mínimos. A verba mensal permanece constante. Juros são arredondados em centavos a cada mês. A simulação aceita até dez dívidas e 600 meses e fica apenas na memória da tela.

5.6 em Relatórios → Anual considera meses encerrados com entradas ou despesas. Destaca a melhor sobra por vencimento e os meses positivos. O gráfico geral inclui compromissos futuros.

## Conferência visual com dados fictícios

Em 360 px, aumento de R$ 80 e redução de 10% renderam R$ 8 por mês. Revista de R$ 20 apareceu como possível recorrência. Para saldos de R$ 1.000 e R$ 2.000, taxas de 1% e 2%, mínimos de R$ 100 cada e extra de R$ 300, ambas as estratégias levaram sete meses. Priorizar a maior taxa reduziu os juros em R$ 31,43. Em 1280 px, o relatório anual distinguiu os dois meses encerrados do mês em andamento.
