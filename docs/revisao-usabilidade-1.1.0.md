# Revisão de uso diário · Finance Board 1.1.0

**Decisão recomendada:** corrigir o registro de pagamentos, a escolha da conta e a identificação da família antes de publicar a versão. Manter a navegação principal e a visualização compacta do Início.

## Método e limites

Quatro agentes percorreram o código local com perspectivas simuladas. A revisão cruzou textos, formulários, permissões e os efeitos das operações na API. As linhas abaixo se referem à versão local 1.1.0 antes das correções. As consequências são hipóteses fundamentadas no código. Não houve entrevistas, medição de tempo, teste com leitor de tela nem nova execução da aplicação nesta revisão. As validações visuais anteriores estão em [Acompanhamento 1.1.0](acompanhamento-1.1.0.md).

| Perfil simulado | Tarefa e ponto de decisão | O que deve ficar evidente |
|---|---|---|
| 19 anos, primeiro emprego, impaciente, celular e Pix | Cadastrar salário e primeiro gasto | Se o salário já está no saldo e de qual conta saiu o Pix |
| 37 anos, detalhista, renda variável, vários cartões | Importar uma fatura e pagar só uma parte | Qual fatura será alterada e quanto continuará devido |
| 44 anos, parceiro convidado, duas famílias, receio de errar | Registrar compra com acesso limitado | Em qual família está e o que tem autorização para fazer |
| 68 anos, baixa visão, uso ocasional, cauteloso | Informar saldo de abertura, registrar conta paga e corrigir engano | Valor, data, conta e efeito de cada botão, mesmo com fonte grande |

A idade contextualiza cada cenário. As recomendações respondem às tarefas e às barreiras observadas. A revisão complementar cobriu planejamento, metas, ajuda, exportação e administração.

## Antes da publicação

### 1. Evitar que um pagamento parcial quite a fatura

A tela começa em “Quitar” e aceita qualquer valor positivo nesse modo. Há uma explicação sobre crédito e juros, mas a pessoa pode interpretar o campo apenas como valor pago. Em uma fatura de R$ 1.000, informar R$ 600 registra R$ 400 de crédito e pode deixar o saldo da fatura em zero. É o comportamento definido para esse modo, sem confirmação separada de que o banco concedeu crédito.

**Fluxo proposto.** Mostrar cartão, vencimento, aberto, conta de origem, “Quanto você pagou?” e “Pago em”. Se o valor for diferente, perguntar pelo destino da diferença. Exigir escolha explícita para desconto, juros, rolagem ou saldo anterior. Exibir o resultado antes de salvar.

**Critério.** Um pagamento simples de R$ 600 deixa R$ 400 em aberto. Só transferir o restante ou zerá-lo após escolha explícita. Conferir caixa, limite e estorno. Validar a regra também na API e preservar importações legítimas.

Evidência em [Cartao.tsx](../apps/web/src/paginas/Cartao.tsx#L327) e [cartoes.ts](../apps/api/src/servicos/cartoes.ts#L722).

### 2. Separar vencimento de pagamento em todos os caminhos

A entrada permite editar “Recebido em”. Na despesa, “Outra data” muda o vencimento, mas “Já paguei” envia hoje. A baixa rápida e o pagamento manual de fatura também usam hoje. Um pagamento de dezembro já incluído no saldo de janeiro pode voltar a reduzir o caixa se for registrado em janeiro.

**Fluxo proposto.** Manter o vencimento e oferecer “Pago em” ou “Recebido em”. Sugerir a data selecionada quando passada e pedir confirmação do dia efetivo. Se for anterior ao acompanhamento, explicar que o saldo de abertura deve incluir a operação. Para compromissos futuros, deixar em aberto até que haja confirmação de pagamento.

**Critério.** Com início em 01/01, uma conta paga em 29/12 e registrada em 03/01 não reduz o caixa novamente. Uma conta de dezembro paga em 03/01 deve reduzi-lo uma vez. Repetir para fatura, despesa avulsa e baixa pela lista.

Evidência em [FolhaDeLancar](../apps/web/src/componentes/FolhaDeLancar.tsx#L140), [LinhaDeLancamento](../apps/web/src/componentes/LinhaDeLancamento.tsx#L66), [Cartao](../apps/web/src/paginas/Cartao.tsx#L346) e [saldosDesde](../apps/api/src/repositorios/firestore/acompanhamento.ts#L14).

### 3. Tornar visível onde o dinheiro vai entrar ou sair

A folha começa em “Padrão”, inclusive depois de cadastrar uma conta no roteiro. O nome da família pode ficar truncado no celular e não aparece na folha. A soma das contas pode continuar correta enquanto a conta errada fica negativa.

**Proposta.** Mostrar “Família Casa da mãe · Conta Banco Azul” no formulário e permitir corrigir o destino antes de salvar. Lembrar a última conta válida por pessoa e família. Na primeira vez com várias contas, solicitar a escolha. Nunca reaproveitar a conta de outra família.

**Critério.** Alternar entre duas famílias com nomes parecidos, usar fonte ampliada e conferir um Pix de R$ 50. Só a conta escolhida deve mudar. Verificar também cadastros fixos.

Evidência em [Layout](../apps/web/src/componentes/Layout.tsx#L254), [SeletorDeConta](../apps/web/src/componentes/SeletorDeConta.tsx#L16) e [FolhaDeLancar](../apps/web/src/componentes/FolhaDeLancar.tsx#L215).

### 4. Proteger a confirmação e o desfazer

O botão da baixa rápida inclui o rótulo dentro de ValorProtegido. No modo oculto, tocar no texto pode apenas revelar o conteúdo. Tocar no ícone do mesmo botão pode registrar a operação. “Estornar” não identifica o pagamento. Uma ocorrência fixa excluída não é restaurável pela lixeira de avulsos.

**Proposta.** Ocultar apenas valores. Manter a ação legível, separar revelar de confirmar e mostrar “Registrar pagamento de R$ 85 · Banco Azul · 05/01”. Explicar que o registro não envia dinheiro ao banco. Identificar o pagamento ao desfazer. Para recorrências, usar “Pular só este mês” e explicar o efeito na próxima ocorrência.

**Critério.** Texto, ícone, toque e teclado conduzem à mesma revisão. Revelar valores nunca registra uma operação. Confirmar a exclusão de uma ocorrência preserva o mês seguinte.

Evidência em [LinhaDeLancamento](../apps/web/src/componentes/LinhaDeLancamento.tsx#L153), [ValorProtegido](../apps/web/src/componentes/ValorProtegido.tsx#L16) e [lancamentos.ts](../apps/api/src/servicos/lancamentos.ts#L554).

## Próxima rodada de simplificação

| Prioridade | Atrito observado | Alteração proposta e condição de aceite |
|---|---|---|
| Alta | [Primeiros passos](../apps/web/src/paginas/Comecar.tsx#L19) pede saldo atual e o [fixo](../apps/web/src/paginas/Fixos.tsx#L286) sugere o dia 10 do mês atual. O salário já recebido pode reaparecer na previsão. | Perguntar “O salário deste mês já está no saldo?”. Se sim, mostrar a primeira ocorrência no próximo mês. Distinguir saldo de hoje do saldo de abertura na configuração familiar. |
| Alta | [Acompanhamento](../apps/web/src/componentes/Acompanhamento.tsx#L27) redefine edições ao trocar a data ou atualizar a prévia. A confirmação conta itens sem mostrar totais ignorados. | Preservar edições compatíveis por ID ou avisar antes de redefinir. Mostrar “Ficam de fora R$ 320 a pagar e R$ 80 a receber”, com lista expansível. Para 01/01, orientar “Use o saldo do fim de 31/12, antes dos movimentos de 01/01”. |
| Alta | [Planejar](../apps/web/src/textos/pt-BR.ts#L110) diz que só a projeção considera assinaturas. O [cálculo](../apps/api/src/servicos/plano.ts#L113) já as deduz do livre. [Detalhes](../apps/web/src/componentes/Planejamento.tsx#L116) exibem despesas, faturas e assinaturas no mesmo nível. | Usar “Livre até o fim do mês” e “Saldo previsto se receber tudo”. Agrupar faturas e assinaturas em “Já incluído nas despesas”. Mostrar a composição ao tocar. Somar cada compromisso uma única vez. |
| Alta | [Importação](../apps/web/src/componentes/ImportarFatura.tsx#L36) pede mês de fechamento e sinal do CSV. O arquivo pode estar nomeado pelo vencimento. | Exibir “Vence 07/01 · fechou 31/12”. Pré-visualizar duas compras e um crédito quando disponíveis. Sugerir somente com evidência e exigir confirmação em caso de dúvida. |
| Média | [Roteiro](../apps/web/src/paginas/Comecar.tsx#L45) inclui sete etapas para o dono, três relacionadas ao cartão. | “Não uso cartão” pula fatura e parcelas quando não há cartão. Saldo, próxima renda e próximos gastos formam o caminho curto. Metas e conquistas ficam disponíveis depois. |
| Média | [Parcelas existentes](../apps/web/src/componentes/GestaoDoCartao.tsx#L93) exigem calcular o que ainda falta. | Pedir “Parcela 4 de 10”, valor de R$ 90 e se já foi paga. Exibir sete parcelas e R$ 630 se a quarta estiver aberta, seis e R$ 540 se paga. Indicar a última fatura e evitar repetir saldo anterior. |
| Média | [Permissões](../apps/web/src/paginas/ConfigurarFamilia.tsx#L214) permitem perfis que substituem a seleção. “Dia a dia” permite comprar, mas não registrar pagamento. A folha pode começar em uma operação vedada. | Mostrar “Meu acesso”, indicar quais permissões serão substituídas, destacar exportação ao selecionar todas e abrir a primeira ação autorizada. Exemplo de texto “Você pode registrar a despesa. Peça a outro membro para confirmar o pagamento.” |
| Média | [Menu](../apps/web/src/paginas/Menu.tsx#L53) separa “Configurar família”, “Famílias” e “Convidar pessoas”. O último convite cria acesso ao app sem incluir a pessoa na família. | Usar “Membros e permissões”, “Trocar ou criar família” e “Convidar para o app”. No convite familiar, mostrar o nome da família e o acesso concedido. Deixar o início do acompanhamento visível para o dono. |
| Média | [Busca](../apps/web/src/paginas/Menu.tsx#L68) não associa PPR ou 13º à entrada. “Primeiros passos” e “Configuração guiada” levam ao mesmo lugar. | Aceitar “13º”, “décimo terceiro”, “PPR” e “participação nos lucros”. Abrir Entrada com o atalho selecionado. Usar o mesmo nome para o roteiro em todas as telas. |
| Média | [Reserva](../apps/web/src/paginas/Metas.tsx#L63) reconhece a meta pelo nome e exibe um alvo calculado que pode divergir do plano salvo. | Identificar a reserva por tipo estável. Mostrar separadamente “Meta escolhida” e “Sugestão com base nos gastos atuais”. Renomear a meta não deve sugerir criar outra. |
| Média | [Exportação](../apps/api/src/servicos/exportacao.ts#L123) preserva o histórico antes do início. O [prompt de IA](../apps/web/src/textos/promptFinanceiro.ts#L7) não explica o corte. O nome do arquivo usa apenas a data. | Explicar o campo acompanhamento, as pendências mantidas e o saldo inicial. Distinguir o histórico da análise ativa e incluir uma identificação de família no arquivo com opção de nome neutro. |
| Média | [Chamados](../apps/web/src/paginas/Chamados.tsx#L42) exigem navegar por páginas. A [API](../apps/api/src/rotas/chamados.ts#L53) ordena a fila da equipe por atualização e a do solicitante por abertura. | Priorizar “Aguardando você” e “Aguardando equipe”. Filtrar por status e buscar assunto ou número. Separar avisos administrativos dos financeiros no sino. |

## O que manter

- A escolha explícita da família ao entrar, o gráfico recolhido e o acesso às configurações fora dos grupos expansíveis.
- O cartão sugerido com revisão manual, as entradas avulsas de 13º e PPR e a data de recebimento editável.
- A lista do que já foi cadastrado nos primeiros passos, a reversibilidade do acompanhamento e a reabertura explícita de chamados.
- A proteção por senha na exportação. Explicar o conteúdo antes de baixar e lembrar que o arquivo contém dados sensíveis.

## Validação proposta com pessoas reais

Usar contas fictícias em emuladores locais. Não orientar a primeira tentativa. Anotar onde a pessoa hesitou, voltou, pediu ajuda ou concluiu com valor divergente. Registrar se ela consegue explicar o efeito antes de confirmar. Medir tempo apenas durante as sessões reais.

1. Cadastrar a conta com salário já recebido e registrar um Pix. Conferir o saldo por conta e a próxima renda.
2. Importar uma fatura que vence em janeiro e fechou em dezembro. Registrar um pagamento de parte do valor e explicar quanto resta.
3. Trocar entre duas famílias de nomes parecidos, registrar uma compra com permissões limitadas e pedir ajuda para pagar.
4. Iniciar o acompanhamento em janeiro, manter uma pendência e ignorar outra. Registrar um gasto pago em dezembro e desfazer uma baixa com valores ocultos.
5. Explicar a diferença entre livre e previsto, localizar o 13º, exportar o período correto e encontrar uma resposta antiga do suporte.

Critério para a primeira rodada de correções: nenhuma operação registrada em família, conta ou data errada e nenhuma dívida encerrada sem intenção explícita. Se houver dúvida sobre o efeito, revisar a interação antes de acrescentar mais texto.
