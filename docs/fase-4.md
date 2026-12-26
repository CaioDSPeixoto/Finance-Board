# Saúde financeira e validação local

Acesse Menu → Minha saúde financeira ou use os atalhos em Planejar.

## 3.4 — Conferência

Use a API local e os emuladores de Auth e Firestore com dados fictícios. A conferência em apps/api/scripts/conferencia-local.mjs comparou os totais mensal e anual do cenário com a exportação, cobriu criação e remoção de orçamento, conflito de atualização (409) e bloqueios de leitor (403). Não houve divergência no cenário. A opção --volume estimou leituras para 36 meses de histórico. Início passou de 39 para 4, Planejar de 39 para 7, notificações de 57 para 22 e cartões de 37 para 2 na comparação do script. São estimativas locais.

Na revisão de 360 px, o mês truncava o ano. Os filtros agora ficam empilhados em telas pequenas. Conferir também navegação por teclado, leitor de tela, instalação e atualização da PWA em aparelho físico antes de liberar. Não foram executados testes unitários.

## 4.1 — Diagnóstico

A posição líquida subtrai o crédito utilizado dos saldos ativos. A evolução por fluxo de caixa é uma estimativa e não cobre todos os bens ou dívidas. Economia prevista usa entradas menos despesas por vencimento, antes de aportes. A cobertura considera os dois meses anteriores com dados dentro da janela e permite selecionar uma conta para a reserva.

## 4.2 — Simulador

Compare pagamento à vista, cartão e adiamento sem gravar compras. Informe o preço total com juros. As parcelas recebem os centavos restantes a partir da primeira. O horizonte é de 12 meses. Confira também parcelas posteriores, fechamento, limite atual e meses negativos. A previsão depende dos registros da família.

## 4.3 — Orçamento

Cada limite pertence à família, mês e categoria. A permissão tetos controla alterações. Valor zero remove o limite. Alterações concorrentes exigem atualizar os dados. Os alertas consideram 80% do teto e a projeção pelo ritmo dos vencimentos até hoje. Uma despesa concentrada no início pode inflar essa projeção.

## 4.4 — Caju

O diagnóstico agrupa sugestões expansíveis por regras locais. Acompanhe categorias, assinaturas, parcelas finais e orçamento. Em Metas, a estimativa considera aportes de pelo menos dois meses na janela dos três anteriores. Mudanças de ritmo e resgates podem alterar a data.

## 4.5 — Relatórios

O relatório mensal usa uma janela de três meses para comparação. O anual usa o ano civil e inclui compromissos cadastrados para meses futuros. O pagamento da fatura afeta o caixa sem duplicar a compra nas despesas. Para gerar uma planilha Excel XML ou imprimir e salvar em PDF, confirme a senha com a permissão exportar. A autorização fica no histórico mesmo se a impressão for cancelada. O JSON completo inclui orçamentos.

## Publicação futura

Publicar primeiro a API e depois a interface. Preservar os índices existentes e conferir a indexação de campo único para vencimento, data e mesReferencia. A coleção orcamentos começa vazia. O emulador não confirma disponibilidade dos índices de produção. Vercel e Firebase remotos ficaram fora da validação.
