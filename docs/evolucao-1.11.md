# 1.11 — Planejamento e fechamento

## 1.11.0 · Auditoria

- Início ocultava falhas de metas ou ritmo atrás de um valor parcial. Agora suspende o cálculo e permite repetir a consulta. A reserva opcional continua sob controle do usuário.
- Regularidade desconta saldo rolado do valor exigível na fatura original. O restante continua na próxima fatura. Compras no cartão entram pela fatura e transferências internas não são receitas.
- Revisão de código de acesso ao plano e análise (papel de leitura por família), compras por lote (saldo esperado, referência OFX e verificações transacionais) e preferências individuais. Não é um teste de intrusão.
- Custo de leitura: o ritmo busca contas, lançamentos, faturas e recorrências. Evitar uma consulta de plano por alerta. A análise mensal já traz os dois períodos anteriores. Não houve medição de cota de produção.
- Android usa a aplicação web, solicita internet e notificações, desabilita backup e tráfego HTTP no manifesto. Revisão estática, sem instalação em aparelho.

## 1.11.1 · Ritmo de gastos

O valor em destaque agora é a cota de hoje, arredondada para baixo em centavos. Divide o saldo livre pelo número de dias até a entrada prevista (mínimo de um dia), ou até o fim do mês. A semana cobre no máximo sete dias. Em Ver cálculo, simule uma compra à vista. O fluxo acumulado inclui recebimentos previstos e subtrai a compra uma única vez, mostrando o mês atual e três seguintes. O simulador completo continua disponível para crédito e parcelamento.

## 1.11.2 · Sinais da Caju

O resumo reutiliza cobranças, faturas e assinaturas para estimar falta de caixa antes da primeira entrada no mês, avisar sobre reajustes e destacar faturas a partir de 40% das entradas. A economia anual é condicional ao cancelamento de uma assinatura sem uso. O Planejar compara o mês projetado com o anterior (aumento de pelo menos 20% e R$ 50). Limiares de produto, sem IA externa. Nenhuma leitura adicional para calcular os sinais. O modo privado continua prioritário.

## 1.11.3 · Importação

Até 12 arquivos do mesmo cartão. Ordenação por data ISO no nome ou último movimento. Comparação do conteúdo ordenado sem depender do sinal ou da posição das linhas. Em séries com mesmo título e número total de parcelas, a presença de uma parcela posterior em outro arquivo impede projetar toda a série a partir da atual. A confirmação é por arquivo. Pagamentos exigem conciliação com a conta de origem, créditos ficam para conferência. Correções de categoria usam a memória opcional já separada por conta e família no navegador.

PDF textual aceita datas ISO, nomes de mês e formatos com barras. Confira o ano inferido e o vencimento. Digitalizações, colunas ambíguas e moedas estrangeiras exigem revisão, sem OCR externo.

## 1.11.4 · Fechamento

Início → Ver fechamento do mês anterior ou selecionar um mês passado. Calculado ao consultar, sem agendador, gravação de cópias ou novas consultas ao banco. Compara o fluxo de pagamentos por data efetiva, incluindo estornos, excluindo ajustes e aportes internos da sobra. A variação estimada soma fluxo externo sem pagamentos de fatura e ajustes de saldo, menos faturas líquidas por vencimento. É uma aproximação do patrimônio registrado, não uma avaliação de mercado ou do total de dívidas futuras. Mudanças retroativas recalculam o resultado. A Caju destaca aporte, melhora ou sobra e sugere uma ação.

## Conferência local · 01/01/2027

Auth e Firestore do projeto demo-finance-board, API em localhost, Edge com dados fictícios. Nenhum teste unitário, serviço de IA ou entrega push externa. A conferência de integração apps/api/scripts/conferencia-local.mjs passou com as verificações de acesso, recuperação, operações financeiras, importação e notificações simuladas. Na primeira execução o cron retornou 503 em silêncio. Dois adiamentos disputavam a mesma versão do documento. A API agora confere se a inscrição já mudou antes de descartar o conflito. A simulação exercita dois agendadores durante e fora do silêncio.

- Desktop 1366 × 768 e celular 390 × 844, Início, simulação, alerta da Caju, Planejar, lote e fechamento sem transbordamento horizontal.
- Saldo de R$ 6.400 menos R$ 900 de aluguel e R$ 1.500 de fatura. R$ 4.000 por nove dias, R$ 444,44 hoje e R$ 3.111,11 em sete dias. Compra simulada de R$ 500 reduziu o saldo de janeiro de R$ 7.000 para R$ 6.500 e fevereiro de R$ 4.500 para R$ 4.000. Aviso do cartão em 50% da renda prevista. Falha simulada de metas suspendeu o valor.
- Dezembro com R$ 3.000 recebidos e R$ 2.100 pagos, sobra de R$ 900 contra R$ 500 em novembro.
- PDF e CSV invertidos com 1/3 e 2/3 de R$ 125,90. Um registro por fatura, sem projeção sobreposta. Estorno e pagamento ficaram separados. Releitura identificou a compra já existente. Data sem ano só usou a referência do nome quando o vencimento coincidiu com o cartão. Senão o app pediu o mês.
- Contrato regenerado, TypeScript e build web. Sem validação nativa do APK, OCR, homologação de todos os layouts bancários ou aferição de custo em produção.
