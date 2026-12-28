# Evolução do Finance Board de 1.1 a 1.5

Etapas locais da [revisão de usabilidade](revisao-usabilidade-1.1.0.md). A versão 1.5.0 consolida o trabalho. As etapas intermediárias não foram publicadas separadamente.

## 1.1.0 · Integridade dos registros

Além do [início do acompanhamento](acompanhamento-1.1.0.md), as baixas manuais agora permitem revisar a data efetiva. Em um gasto pago em dezembro, informe dezembro em Pago em, mesmo que o cadastro seja feito em janeiro. A revisão da abertura protege as edições ao atualizar e detalha as pendências ignoradas.

Quando o valor pago é menor, a opção inicial mantém a diferença na mesma fatura. Transferir saldo e informar desconto exigem escolhas próprias. A API recusa quitação divergente sem confirmarDiferenca. A importação continua usando antecipacao para pagar uma parte e total para o valor exato. A confirmação de um pagamento registra um fato, sem conexão bancária.

A folha identifica a família e lembra a conta usada após salvar, por usuário, família e navegador. Sem preferência, sugere a única conta não padrão ou pede escolha entre várias. A baixa rápida permite revisar conta, valor e data. Desfazer um registro usa a data original para anular o efeito no mesmo período. Uma ocorrência fixa pede confirmação e informa que não vai para a lixeira.

## 1.2.0 · Menos decisões no cadastro

O roteiro permite pular o bloco de cartões. O cadastro de renda mensal identifica salário já incluído e mostra o primeiro vencimento. A busca oferece 13º e PPR. O menu diferencia o convite para o app do convite familiar. O link de convite informa ações autorizadas e notificações, sem nomes ou valores da família. Meu acesso resume as permissões. A tela distingue criar um gasto de registrar sua baixa.

No planejamento, a composição das despesas identifica os valores de faturas e assinaturas que já estão no total. Apenas a projeção inclui entradas futuras.

## 1.3.0 · Cartões e faturas

A importação pede mês de vencimento, calcula o fechamento com os dias cadastrados e mostra as duas datas completas. Se houver data ISO compatível no nome do arquivo, um botão permite aceitar a sugestão. O CSV exibe uma amostra antes da importação para verificar o sinal das compras e créditos.

Para uma compra em andamento, informe o valor unitário, o número atual, o total e se a parcela já foi paga. O fechamento selecionado é o da primeira parcela ainda em aberto. Com valores iguais, 4/10 de R$ 90 gera sete restantes (R$ 630) ou seis (R$ 540) se a quarta já foi paga. Parcelas de valores diferentes precisam de revisão manual. A reserva de emergência passa a ter identificação própria, preservada nas edições e compatível com os nomes antigos.

## 1.4.0 · Orientação da Caju durante a tarefa

A Caju aparece no fluxo, sem cobrir botões, para renda já contabilizada, parcelamento e pagamento parcial. Na folha de lançamento, a indicação de repetição compara descrição, data e valor com o mês ou a fatura selecionada. Uma compra parcelada usa o valor da primeira parcela. A indicação não exclui nem bloqueia lançamentos. A conferência usa consultas do app com cache e pode consumir leituras quando o mês não está carregado. Não há modelo de IA externo. O modo manual desativa as dicas automáticas e os avisos indispensáveis do formulário permanecem.

## 1.5.0 · Acessibilidade e suporte

A troca de família ganhou identificação adicional para nomes parecidos. A interface ajusta quebras de linha, áreas de toque, rolagem, foco e redução de movimento. O componente de valores protegidos oculta o conteúdo também da árvore de acessibilidade. A confirmação da baixa retira ações concorrentes. Cancelar um estorno mantém a linha aberta.

Os chamados têm busca por número ou título e filtro por situação nas páginas carregadas. Carregue mais para incluir chamados antigos sem consultar todo o histórico automaticamente. As notificações distinguem administração e finanças. A exportação permite um nome de arquivo neutro e o prompt orienta a considerar o início do acompanhamento.

## Evidências locais · 28/12/2026

Usamos dados fictícios, Auth e Firestore emulados e navegador local. Nenhum teste unitário foi executado.

| Fluxo | Resultado observado |
| --- | --- |
| Pagamento de fatura | A API devolveu 409 ao tentar quitar com diferença sem confirmação. O pagamento parcial de R$ 600 em R$ 1.000 deixou R$ 400 abertos e R$ 4.600 disponíveis de R$ 5.000. |
| Início e Planejar | Ambos indicaram R$ 3.315 livres para R$ 3.400 em contas e R$ 85 pendentes. |
| Renda, PPR e baixa | A renda já contabilizada começou em janeiro. A busca abriu Entrada com PPR selecionado. A baixa mostrou conta e data de dezembro. |
| Abertura e duplicidade | A revisão exibiu uma pendência ignorada de R$ 85 antes da confirmação. A Caju sinalizou o gasto repetido sem impedir o cadastro. |
| Cartão | As prévias de 4/10 exibiram R$ 630 e R$ 540. Um CSV fictício com vencimento em 07/01/2027 indicou fechamento em 15/12/2026, duas compras e um crédito. |

Inspeção de 11 estados em 390 × 844 e 1366 × 844. Sem transbordamento horizontal do documento. No Início, verificamos também 360 px com fonte raiz em 125%. As prévias não equivalem à gravação de todos os cenários. Ainda cabe validar com pessoas reais, dispositivos físicos, leitor de tela e famílias com diferentes permissões. A compilação do Vite alerta para pacotes acima de 500 kB e extensões de importação na configuração.
