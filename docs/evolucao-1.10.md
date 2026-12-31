# Caju 1.10

## 1.10.0 — Início

Saldo livre do resumo menos compromissos após o mês até a entrada inclusive e sugestões livres restantes. Mesma preferência local de Lançamentos. Divisão em centavos por dias até o recebimento ou fim do mês, semana limitada ao período. Alerta compara despesas avulsas pagas com vencimento hoje, fora do crédito, com a cota antes delas.

## 1.10.1 — Padrões em Planejar

Três meses de histórico por vencimento, incluindo compras. Mesma descrição, valor, data e origem sugerem duplicata. Dobro da mediana com duas amostras gera alerta. Uma ocorrência por mês em meses consecutivos sugere recorrência ou possível aumento. Categoria unânime em duas ou mais ocorrências anteriores vira sugestão. Anualização das assinaturas ativas sem pausadas. Sem IA, escrita ou alerta externo.

## 1.10.2 — Planejamento

GET plano aceita meses=24 sob demanda. Padrão de 12 meses preservado. Fixos, assinaturas e metas são projetados sem gravar o segundo ano. O calendário destaca o primeiro déficit e as últimas parcelas. Comparação mensal antes/depois de aumento, redução, perda de renda mensal líquida informada, compra ou antecipação. A antecipação apenas desloca parcelas dentro do horizonte em faturas totalmente abertas, sem juros ou descontos.

## 1.10.3 — Importação

Até 12 faturas CSV/OFX do mesmo cartão. Prévia de compras pendentes e projeções selecionadas entre arquivos. Sequências prováveis agrupam estabelecimento, total de parcelas e valor. Confira em ordem cronológica, confirmando por fatura. A prévia não elimina sobreposições ainda não gravadas. A conciliação de cada fechamento mantém o controle de repetição e a memória opcional de categorias corrigidas por usuário e família neste navegador. Reembolsos e estornos identificados ficam para conferência manual, sem criar compra. Novos cabeçalhos em português e inglês, sem garantia para todos os bancos.

## Validação local e publicação

Em 31/12/2026, Edge em 390 × 844 e 1366 × 768, API local e emuladores Auth e Firestore do projeto demo-finance-board. Dados fictícios. Sem testes unitários. Nenhum serviço de IA ou banco de produção usado.

- No Início, R$ 3.600 menos três despesas de R$ 25 e R$ 800 de aluguel antes da entrada de 08/01 resultaram em R$ 2.725, R$ 340,62 por dia e R$ 2.384,37 em sete dias. A importação de R$ 32,90 reduziu a sugestão a R$ 2.692,10. Com entrada adicional prevista para hoje, o período foi limitado a um dia e o valor da entrada não foi somado.
- A API reaproveita os lançamentos do resumo para os avulsos e a entrada do mês. O Início consulta o plano caso falte uma entrada no mês ou ao abrir detalhes. A consulta de metas segue a preferência. O custo de leitura pode subir com o histórico de compras e com a janela de 24 meses.
- Assinatura possível de R$ 25 apareceu como R$ 300 por ano. Uma cobrança de R$ 65 após duas de R$ 25 gerou aviso de valor atípico.
- Calendário com 24 botões de dezembro de 2026 a novembro de 2028 e receita fixa no último mês. Simulação de quatro parcelas de R$ 150 antecipadas em dezembro reduziu o saldo inicial em R$ 600 e convergiu em abril. Sem excesso de largura nas telas inspecionadas.
- Dois CSV sintéticos com cabeçalhos alternativos, parcelas 1 e 2 de 3 e reembolsos. A seleção somou R$ 65,80. Após confirmar a primeira fatura e reabrir o lote, apenas R$ 32,90 continuaram selecionáveis. Sem validação com arquivos reais de outros bancos.
- Contrato OpenAPI e tipos sincronizados, TypeScript API e web, build Vite e PWA e verificação de versão concluídos. Atualizar a API antes da web. Nenhum índice novo definido. Entrega consolidada em 1.10.3, sem publicação nesta etapa.
