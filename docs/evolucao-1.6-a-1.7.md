# 1.6.0 e 1.7.0 · Confiabilidade e uso diário

## 1.6.0 · Conferência financeira

Em Contas → Extrato da conta, selecione a conta. Se o valor estiver errado, abra “O saldo está diferente?”. A comparação indica quanto o aplicativo mostra a mais ou a menos. O mês altera só o extrato. Se faltou um lançamento, registre-o. Use a correção manual apenas quando não houver uma entrada ou despesa a lançar, como no caso de um saldo inicial incorreto. Só quem tem permissão pode corrigir. O motivo e o valor ficam no histórico e no extrato. O saldo esperado é verificado dentro da transação. Reservas mantêm o fluxo próprio de resgate.

### Simulação local em Auth e Firestore, família fictícia, dezembro de 2026 a março de 2027

- R$ 4.000 em conta. Transferir R$ 120 resultou em R$ 3.880 e R$ 120. O estorno restaurou os saldos.
- Cada compra manual de R$ 1.000,01 foi dividida em R$ 333,34, R$ 333,34 e R$ 333,33 de dezembro a fevereiro. Três compras manuais e um item importado de R$ 100 formaram R$ 1.100,02 na primeira fatura. Antecipar R$ 200 deixou R$ 900,02 e R$ 3.800 em conta. Estornar restaurou os dois valores.
- A referência OFX sem lote era descartada pela rota, o que gerava compras manuais nos ensaios. Agora o esquema rejeita esse caso. Com lote, repetir a referência ou repetir o mesmo item sem referência retornou 409. Compras manuais iguais continuam possíveis.
- Alterar a conta fixa de R$ 85 para R$ 92 atualizou os três meses consultados. A exclusão retirou as três ocorrências abertas.
- Na interface, ajuste de −R$ 50 resultou em R$ 3.950 e apareceu com motivo no extrato e na exportação. Com R$ 24 em aberto, Início, Planejar e JSON indicaram R$ 3.926 livres. Planejamento e exportação coincidiram em dezembro, janeiro e fevereiro (R$ 3.926, R$ 2.825,98 e R$ 1.825,96). A fatura fechada em dezembro vence em janeiro.

## 1.7.0 · Uso diário

- Início → Lançar rápido abre o formulário comum com valor em foco, data de hoje e sem repetição nem baixa automática. Categoria, cartão e data abre o formulário completo. A ação principal fica ao alcance do polegar.
- Em Lançamentos, toque em uma entrada ou gasto elegível e selecione Repetir hoje ou Favoritar. A cópia é avulsa e revisável, sem herdar quitação ou recorrência. Metas, compras de fatura e gastos convertidos para crédito ficam fora desse fluxo. São até seis favoritos por usuário e família neste navegador. Apenas mês e identificador ficam na preferência. Ao abrir os favoritos, o aplicativo consulta os meses correspondentes usando o cache. Se o original for removido ou mudar de mês, remova a referência antiga.
- Buscar no Início abre a busca do Menu. A partir de duas letras, consulta também lançamentos, categorias e faturas do mês selecionado. Para controlar leituras, compras detalhadas são carregadas sob demanda por mês de vencimento. A pesquisa não varre todo o histórico. Os dois acessos mais frequentes entre contas, cartões, fixos, metas e saúde financeira ganham atalhos após duas visitas. Os grupos originais permanecem estáveis.
- Tipo e situação ficam salvos localmente por usuário e família. Links com parâmetros têm prioridade. Limpar filtros redefine a preferência. Vencem hoje e Em atraso usam o período exibido, sem persistir o prazo. A descrição pesquisada não é gravada nas preferências.
- As mudanças integram uma única versão local 1.7.0. A etapa 1.6.0 não teve publicação independente.

### Revisão por perfil e evidências

Cenários simulados em sessões locais, sem entrevistas com pessoas reais.

| Perfil | Tarefa e resultado |
| --- | --- |
| Pessoa com pressa usando uma mão | Lançar rápido abriu com foco no valor. R$ 35 pagos reduziram o saldo de R$ 3.950 para R$ 3.915. |
| Responsável pelas contas da família | Ajuste com justificativa apareceu no extrato. O controle de comparação distingue o campo não preenchido de um zero digitado. |
| Pessoa que repete gastos | Favoritar Padaria, reabrir o Início e repetir trouxe R$ 24, conta e descrição. A Caju sinalizou a possível repetição. |
| Pessoa que acompanha o cartão | Buscar farmacia sem acento em janeiro encontrou Farmácia na fatura que fechou em dezembro. |
| Pessoa que consulta só despesas | O filtro Gasto persistiu ao reabrir a página. Duas visitas a Contas fizeram aparecer o atalho em Mais usados. |
| Pessoa com baixa visão e teclado | A folha rápida em 360 px com fonte raiz a 125% não teve rolagem horizontal. Conferidos foco, Tab, Escape e árvore de acessibilidade do Edge com nomes do diálogo, valor, descrição, conta, pagamento e confirmação. A avaliação com leitor de tela falante e aparelho físico continua pendente. |

Inspeção visual no Edge local em 390 × 844 e 1366 × 844. Revistos Início, favorito, repetição, lançamento rápido, extrato, busca de lançamentos e compras, filtros e botões. A quebra do botão Limpar foi corrigida. Dados descartáveis, sem uso de Firebase de produção, arquivos reais ou testes unitários. As simulações cobrem casos representativos e não garantem todas as combinações de cálculos ou permissões.

### Conferência final

Com duas famílias fictícias, o seletor voltou a aparecer na entrada. A segunda família exibiu favoritos vazios, nenhum filtro de tipo e nenhum gasto da primeira. Após carregar a lista, foi possível favoritar por clique e teclado. Escape retornou ao botão de origem e Ver extrato levou o foco ao mês. Contrato regenerado, versões sincronizadas e TypeScript de ambas as aplicações e build web concluídos. O Vite ainda alerta sobre arquivos acima de 500 kB e imports sem extensão na configuração.

Na revisão do extrato, a opção “O saldo está diferente?” passou a mostrar a diferença em linguagem direta. A simulação por teclado confirmou igualdade, R$ 50 a mais e R$ 50 a menos. Revisar manteve R$ 4.000 e confirmar alterou para R$ 3.950. A automação sem selecionar o valor anterior concatenou dígitos em uma tentativa, por isso repetimos com foco e seleção explícita no campo.
