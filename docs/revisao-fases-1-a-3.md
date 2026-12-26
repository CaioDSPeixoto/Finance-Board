# Revisão das fases 1 a 3

Diagnóstico anterior às correções, baseado em d318558. Consulte a [entrega e validação de 1.2 a 3.3](consolidacao-1-2-a-3-3.md) para o estado atual. Recomendo uma rodada curta de estabilização antes da próxima fase. O critério é preservar o saldo realizado, tornar previsões explicáveis e permitir corrigir erros sem perder lançamentos.

## Evidência e limites

Revisão dos fluxos de autenticação, permissões, armazenamento, lançamentos, contas, cartões, metas, planejamento, exportação, alertas e navegação. TypeScript da API e da interface concluído sem erro. A conferência de integração local em apps/api/scripts/conferencia-local.mjs terminou com código 0, incluindo o reconciliador. Usamos Auth e Firestore emulados, dados fictícios e o fuso America/Sao_Paulo. Sem testes unitários ou acesso ao banco hospedado.

A conferência verifica códigos HTTP e reconcilia o arquivo do cenário. Alguns números são apenas impressos pelo roteiro. Não comprova todas as combinações de valores e datas. As observações da interface usam o código e a validação visual da entrega anterior. Não foram verificados nesta rodada o deploy, os índices reais, a entrega de e-mail, acessibilidade com leitor de tela ou custos sob carga. Não há base para atribuir uma porcentagem de eficiência.

## Correções antes de avançar

### 1. Fase 1 — Separar data prevista de liquidação

**Reproduzido.** Em 26/12/2026, com saldo zero, a API aceitou uma entrada de R$ 3.000 com vencimento e pagamentoEm em 10/01/2027. Respondeu 201, marcou a entrada como quitada e passou a mostrar R$ 3.000 disponíveis. A tela normal envia hoje. A falha está na validação do servidor.

Ver apps/api/src/esquemas-financeiro.ts, linha 188, e servicos/lancamentos.ts, linhas 180–203. Validar a data efetiva no fuso da família antes de aplicar efeitos. Revisar também pagamentos avulsos, faturas e estornos. Aceitar vencimentos futuros e pagamentos antecipados feitos hoje. Uma liquidação futura deve ser recusada ou ficar agendada sem movimentar a conta. Conferir a virada de dia em fusos diferentes.

### 2. Fases 2 e 3 — Unificar previsões de caixa

**Reproduzido.** Com saldo zero e assinatura de R$ 25 em 01/12, fechamento dia 27 e vencimento dia 28, o Início projetou R$ 0 e Planejar projetou −R$ 25 para dezembro. O saldo disponível de R$ 0 estava correto. A Caju pode deixar de sinalizar o déficit no Início. A análise de folga das metas também não considera a assinatura antes da confirmação.

Ver servicos/resumo.ts, linhas 56–60 e 119–124, servicos/plano.ts, linhas 42–79, servicos/metas.ts, linhas 419–437, e componentes/Caju.tsx, linhas 62–68. Extrair a previsão de recorrências por vencimento. Usar a mesma base em fluxos que prometem o mesmo saldo e identificar o componente estimado. Manter o limite real separado. Confirmar uma cobrança deve substituir a previsão, sem alterar o total projetado para o mesmo valor e vencimento. Conferir também meses curtos, virada de ano e fechamento anterior ao vencimento em outro mês.

### 3. Fase 2 — Corrigir o ciclo de assinaturas

**Reproduzido.** Confirmei a cobrança de dezembro e excluí a compra, sem pagamentos na fatura. A exclusão retornou 204. O valor sumiu do mês e a próxima cobrança permaneceu em 01/01. Não é possível reconfirmar dezembro pelo mesmo fluxo. Outro cadastro com início em 05/09 ficou aguardando setembro no cartão enquanto o plano começava em dezembro.

Ver servicos/cartoes.ts, linhas 350–361 e 482–506, servicos/plano.ts, linhas 42–54, e componentes/GestaoDoCartao.tsx, linhas 115–121. Distinguir desfazer confirmação, pular mês e encerrar previsão. Preservar a competência da cobrança e impedir duplicação ou retrocesso quando já houver meses seguintes confirmados. Exibir competências anteriores pendentes separadamente, sem presumir dívida nem baixa.

### 4. Fase 2 — Garantir doze meses completos em qualquer rota

**Risco encontrado no código.** O Início completa fixos e metas para perfis de escrita. O Planejar e a exportação usam registros já materializados. Após a virada de mês, abrir diretamente o Planejar ou exportar antes do Início pode omitir o último mês de despesas. A mesma limitação atinge uma família acessada apenas por leitores naquele período.

Ver servicos/resumo.ts, linhas 51–54, servicos/fixos.ts, linhas 335–376, servicos/plano.ts, linhas 15–30, e servicos/exportacao.ts, linhas 83–104. Projetar ocorrências faltantes em leitura, respeitando pausas, exceções e encerramentos. Comparar os doze meses antes e depois de abrir o Início, com dono e leitor. Distinguir conta prevista de lançamento existente no JSON.

## Demais recomendações

- **Consumo.** Resumo e planejamento consultam faturas desde 0001-01-01. Cartões e notificações também percorrem o histórico de faturas. A busca de pendências filtra o fim do período no servidor da aplicação depois da leitura. Medir documentos por rota com 1, 12 e 36 meses de dados locais. Separar faturas abertas antigas do intervalo necessário, sem perder atrasadas. Ver servicos/cartoes.ts, linhas 170–177 e 571, e servicos/lancamentos.ts, linhas 107–126.
- **Exportação.** O JSON inclui registros financeiros, histórico selecionado, compras agrupadas e projeções. A serialização em memória percorre as coleções completas. Validar volume, tamanho, duração e reconciliação com uma família grande. A auditoria registra geração autorizada, sem comprovar que o navegador salvou o arquivo. Identificar a data do evento e o mês de competência separadamente.
- **Navegação.** Os links mensais em componentes/Planejamento.tsx, linhas 55–61, levam ao cartão sem o mês da fatura. A página abre a fatura pendente ou atual. Levar a pessoa diretamente ao fechamento da parcela escolhida. Usar o identificador do ciclo, pois o vencimento pode cair no mês seguinte.
- **Caju e privacidade.** Os valores são mascarados nas novas listas, mas títulos de compras e assinaturas continuam visíveis. Definir se a preferência deve incluir descrições. Conferir foco, toque, fechamento, fixação e navegação do guia em tela estreita e com fonte grande. Em componentes/Caju.tsx, linhas 182–183, foco e ponteiro compartilham um estado de pausa. Sair com o ponteiro pode reiniciar o tempo com foco ainda no balão.
- **Qualidade.** O cálculo comum em montarPlano recebe sete argumentos, vários como DocumentData[]. Adotar um objeto tipado e adaptar documentos na entrada. Atualizar as instruções antigas de docs/estabilizacao.md e docs/fase-3.md que ainda descrevem a navegação e a dica anteriores.

## O que preservar

A conferência isolada cobriu restrições de membro, idempotência, conflitos de edição e de fatura, transferência, reserva, recuperação por link, invalidação da sessão anterior e reconciliação. No cenário adicional, pagar R$ 40 de uma fatura de R$ 100 debitou R$ 40, manteve R$ 60 de limite utilizado e transferiu R$ 60 para o próximo ciclo. O estorno restaurou saldo zero, R$ 100 utilizados e nenhum valor transferido. Preservar esses resultados.

## Critério de saída

Resolver os itens 1 a 3, reproduzir a virada de mês do item 4 e garantir o mesmo horizonte nas duas rotas. Repetir a conferência isolada e conferir manualmente o arquivo exportado, os alertas da Caju e os saldos. Medir leituras antes de ampliar o uso. Publicar API e interface de forma coordenada e conferir o ambiente hospedado separadamente.
