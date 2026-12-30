# 1.8.0 · Simulador, reserva e uso diário

## Navegação e ações

A lupa no Início abre a busca com foco no campo. Favoritos ficam em Lançamentos. Os atalhos antes agrupados em Extras opcionais ficam visíveis conforme as permissões. O guia apresenta as funções antes de Fale com a equipe. Saúde financeira mantém Diagnóstico e Simulador. A retirada de Orçamentos, Relatórios, Dívidas e Radar da interface preserva os dados anteriores.

Abrir o painel de notificações não marca os avisos. Abrir um item ou marcar todos como lidos retira os avisos da lista padrão. Mostrar também as lidas permite revê-los. O navegador guarda até 500 identificadores por lista, separados por usuário e, para avisos financeiros, família. A leitura não sincroniza entre dispositivos nem desativa push.

Uma barra indica gravações em andamento. Confirmações e lançamentos também mostram carregamento e respeitam a redução de movimento.

## Cartões

Na criação, quem pode configurar tetos escolhe reais, percentual ou nenhum teto. A API grava cartão e teto juntos. O percentual vira um valor fixo em reais naquele momento. Alterar o limite bancário depois não recalcula o teto. O ajuste individual fica no cartão e o teto conjunto permanece na lista de cartões.

## Reserva de emergência

A reserva não vence. Datas antigas deixam de orientar o cálculo e são removidas ao salvar a edição. Metas comuns mantêm prazo. A referência de saldo é seis meses de custos fixos e assinaturas, com possibilidade de ajuste.

A referência mensal usa 10% das entradas da categoria salário pelo vencimento no mês, excluindo descrições iniciadas por 13º ou 13°. A sugestão respeita o que falta para a meta. É possível guardar aos poucos, inclusive sem salário registrado. Só aportes confirmados contam como guardados. A referência não cria dívida ou compromisso futuro. Registrar um aporte não movimenta dinheiro no banco.

## Simulador de compra

Informe preço à vista, total no crédito com juros se diferente e quantidade de parcelas. A simulação não cria lançamentos. Compara caixa após compromissos, limites disponíveis, tetos individuais e geral, faturas e assinaturas previstas. Usa fechamento e vencimento para distribuir parcelas. Prioriza menor preço, menos cartões e maior folga no pior mês.

A projeção cobre 12 meses. Não recomenda parcelas fora desse horizonte nem opções que deixem um mês negativo. A divisão entre dois cartões depende da aceitação da loja e usa a mesma quantidade de parcelas. Além do meio e dos extremos, o cálculo considera os limites de cada mês e uma distribuição por resto da divisão em centavos. Desde a 1.8.10, o saldo previsto inclui apenas receitas em aberto com vencimento a partir de hoje, no fuso da família. Se nenhuma opção couber, sugere esperar e indica quando o caixa projetado comportaria o pagamento, se possível. O saldo mensal não garante dinheiro disponível no dia da compra.

Veja também a [auditoria financeira da 1.8.0](auditoria-1.8.0.md).

## Validação local

Emuladores locais e navegador em 390 × 844 e 1366 × 844, sem testes unitários. Verificados Início, busca, menu, leitura em lote, carregamento, cartões, reserva e simulador sem transbordamento horizontal.

Com R$ 361 livres, dois cartões com R$ 800 disponíveis cada, teto mensal de R$ 400 por cartão, renda futura de R$ 3.000 e crédito em três parcelas, os resultados foram os seguintes.

| Preço | Sugestão |
| --- | --- |
| R$ 150 | À vista |
| R$ 600 | Um cartão |
| R$ 1.200 | R$ 600 em cada cartão |
| R$ 1.700 | Esperar |

Em cadastros posteriores, 30% de R$ 3.000 geraram teto de R$ 900 e o teto direto de R$ 400 foi preservado. Para salário de R$ 3.000, a referência foi R$ 300. Aportes de R$ 15 e R$ 24 deixaram R$ 361 para completar a reserva de R$ 400, sem cobrança no mês seguinte.
