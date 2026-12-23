# Requisitos de correção herdados da v1

A v1 do Financeiro (módulo de outro projeto do autor) tinha defeitos conhecidos. A v2 nasce sem eles. Cada linha abaixo é um requisito de aceite. O defeito D28 é conceitual e orienta o modelo de dados.


O número de cada defeito cruza com `legado-v1/especificacao-v1.md`.

| # | Defeito atual | Comportamento correto na v2 |
|---|---|---|
| D1 | Parcela, "mover" e parcela de dívida transbordam em dias 29 a 31 (31/01 + 1 mês = 03/03) | Somar meses limitando ao último dia do mês destino (31/01 vira 28/02 ou 29/02). Validar nos casos de fim de mês |
| D2 | "Hoje" calculado em UTC | "Hoje" no fuso do usuário (padrão America/Sao_Paulo, configurável). Datas de vencimento são tipo `date` sem hora |
| D3 | `openAmount` fica desatualizado após editar o valor | Não guardar `openAmount`. Derivar sempre: `valor - pago - restante movido`. Uma única fonte de verdade |
| D4 | Item `moved` pode ser editado e vira `pending` sem tratar o item criado | Item movido é imutável. Para desfazer, existe a ação "desfazer movimentação", que apaga o item destino se ele estiver intocado |
| D5 | `toggleStatus` não limpa o restante carregado do parcial | Existe uma única ação de pagamento. Alternar "pago" passa pelas mesmas regras de pagar e estornar |
| D6 | Valor lido com `parseFloat`, aceita zero e negativo | Valor em centavos inteiros, estritamente maior que zero. Tipo (receita ou despesa) define o sinal. Entrada aceita `1.234,56` |
| D7 | Conta fixa depende do nome da categoria em pt-BR | Recorrência é uma entidade própria, escolhida por uma opção explícita no formulário, independente de categoria e de idioma (ver 6.2) |
| D8 | Não dá para editar ou parar uma conta fixa | Recorrência com editar, pausar, encerrar (data fim) e "alterar a partir de". Efeito só para meses futuros |
| D9 | Templates rápidos sem tela para criar | Criar a partir de um lançamento ("salvar como atalho"), listar e excluir |
| D10 | Excluir board deixa orçamentos, metas e templates órfãos | Exclusão em cascata de tudo do board, ou arquivamento (soft delete) com prazo para restaurar |
| D11 | Status de dívida não vira "vencida" sozinho | Status derivado na leitura a partir de saldo e vencimento. Só "renegociada" e "quitada" são estados gravados |
| D12 | Juros, cartão e vínculo de pagamento da dívida nunca são gravados | Dívida exige taxa de juros mensal e tem formulário para ela. Pagamento de dívida pode gerar a saída no caixa (ver 5) |
| D13 | Rate limit em memória | Limite compartilhado (Redis ou banco) ou gateway. Mesmo critério por usuário e ação |
| D14 | Convite sem validação nem anti-duplicidade | Validar e-mail, impedir convidar quem já é membro, convite pendente único por (board, e-mail), expiração do convite |
| D15 | Meta: soma não atômica | Aporte é um registro (movimentação da meta). O total é a soma, nunca sobrescrita |
| D16 | Cartão do usuário, lançamento no board com cópia do nome | Cartão pertence a um board ou tem visibilidade explícita (ver seção 4) |
| D17 | Remover membro permite remover o dono da lista | Dono não é removível. Transferir propriedade é uma ação à parte |
| D18 | Renomear categoria fixa é permitido e não atualiza orçamentos | Categoria é entidade com id. Orçamentos e lançamentos apontam para o id. Renomear não mexe em dados. Categorias do sistema são protegidas |
| D19 | Lançamento pago não pode ser editado nem excluído, sem estorno geral | Estorno de pagamento (parcial ou total) com trilha. Ver D20 |
| D20 | Sem histórico de alterações | Log de auditoria (quem, quando, antes e depois) em lançamentos, dívidas e pagamentos. Exclusão lógica |
| D21 | Lançamentos legados sem `boardId` invisíveis | Não se aplica: a v2 começa do zero e toda entidade pertence a uma família |
| D22 | Uso do cartão conta só lançamentos do ciclo e `amount` total | Limite comprometido considera compras do ciclo **e** parcelas futuras ainda não faturadas (ver seção 4) |
| D23 | Pagar em massa pode pagar parcial já movido | O servidor valida a mesma elegibilidade que a tela |
| D24 | Editar cartão no lançamento não permite remover | Campo de cartão limpável |
| D25 | CSV com status em código interno e rótulos só em pt | Exportação traduzida pelo idioma do usuário |
| D26 | Datas de ordenação e agrupamento por string | Tipos de data nativos no banco |
| D27 | Moeda em float | Inteiro em centavos (ou `decimal`). Arredondamento definido: parcelas distribuem o resto de centavos nas primeiras |

Defeito de conceito (maior que os demais):

**D28. `date` mistura três datas diferentes.** Hoje o mesmo campo é a data da compra, a data de vencimento e a data de competência. Para cartão isso quebra o fluxo de caixa. Na v2, lançamento tem pelo menos **data de competência** (quando o gasto aconteceu, usada em orçamento e relatório por categoria) e **data de vencimento** (quando o dinheiro sai, usada em fluxo de caixa, vencidos e planejamento). Para dinheiro e débito, são iguais. Para cartão de crédito, a data de vencimento é a da fatura.

---
