# Paridade com a v1

Para cada coisa que a v1 fazia, estas tabelas dizem o que acontece na v2. A coluna Fase diz quando entra, não se já está pronto. O estado de cada fase está em `metas.md`. Quem quiser saber como a v1 funcionava abre `legado-v1/especificacao-v1.md`. Quem quiser saber por que um defeito não se repete abre `requisitos-herdados-da-v1.md`.

Situações:
- **Mantido:** continua com o mesmo sentido.
- **Refeito:** continua, mas com regra nova que corrige defeito ou melhora o uso.
- **Novo:** a v1 não tinha.
- **Depois:** está desejado, fora das fases v2.0 a v2.3.
- **Removido:** deixou de existir de propósito.

## Lançamentos e pagamentos

| Na v1 | Na v2 | Fase |
|---|---|---|
| Receita e despesa com vencimento | **Mantido.** Valor em centavos, vencimento sem hora, estritamente maior que zero | v2.0 |
| Duas datas misturadas num campo | **Refeito.** Competência e vencimento separados (D28) | v2.0 |
| Status `paid`, `pending`, `partial`, `moved` gravados | **Refeito.** Pagamento é registro e o status é derivado (D3, D5) | v2.0 |
| Pagar total e parcial | **Refeito.** Vários pagamentos por lançamento, o aberto é derivado | v2.0 |
| Parcial gerando restante no mês seguinte | **Removido.** O lançamento fica aberto pelo restante | v2.0 |
| Mover para o mês seguinte | **Refeito como adiar.** Muda só o vencimento, sem status "movido" (D4) | v2.0 |
| Reverter pagamento só se total | **Refeito.** Estorno de pagamento, parcial ou total, com trilha (D19) | v2.0 |
| Editar bloqueado se pago | **Refeito.** Edição respeita o valor já pago (não deixa o valor ficar abaixo do pago) | v2.0 |
| Excluir bloqueado se pago | **Mantido.** Só o dono exclui, e só sem pagamento ativo. Exclusão lógica | v2.0 |
| Parcelamento de 1 a 60 com resto de centavos nas primeiras | **Mantido** (regra de centavos) e **corrigido** para dias 29 a 31 (D1) | v2.1 (junto do cartão) |
| Título automático de parcela `(i/N)` | **Mantido** | v2.1 |
| Notas e tags | **Refeito.** Observação opcional (até 500 caracteres) já existe. Tags ficam **Depois** | v2.0 e Depois |
| Cartão como texto no lançamento | **Refeito.** O lançamento aponta para um cartão da família | v2.1 |
| Conta fixa por nome de categoria | **Refeito.** Recorrência própria, com editar, pausar e encerrar (D7, D8) | v2.0 (mensal básica, ainda não implementada) |
| Atalhos sem tela | **Refeito.** Criar a partir de um lançamento, listar e excluir (D9) | Depois |
| Ações em massa (pagar, mover, excluir, até 100) | **Depois.** Pagar em massa só se o servidor repetir a mesma validação da tela (D23) | Depois |
| Filtros (texto, status, tipo, tag, janela de vencimento) | **Refeito.** Filtro simples por mês e situação. Busca por texto e tag **Depois** | v2.0 e Depois |
| Ordenação por data, valor e status | **Mantido** | v2.0 |
| Modo privacidade | **Depois** | Depois |
| Exportação CSV | **Depois** (traduzida, D25) | Depois |
| Tempo real por assinatura do banco | **Refeito.** Consulta da versão da família a cada 20 segundos | v2.0 |

## Contas, categorias e cartões

| Na v1 | Na v2 | Fase |
|---|---|---|
| Não havia conta bancária | **Novo.** Conta com saldo atual derivado de pagamentos | v2.0 |
| Categoria como texto | **Refeito.** Entidade com id, 18 padrão, uma marcada como essencial, sem categoria cai em "sem categoria" com aviso (D18) | v2.0 |
| Categorias fixas Alimentação, Transporte, Cartão Fixo, Contas Fixas | **Removido.** Categorias padrão novas, sem dependência de nome | v2.0 |
| Cartão pessoal, limite e ciclo | **Refeito.** Cartão da família com fatura, limite comprometido e parcelas futuras (D16, D22) | v2.1 |
| Sem fatura nem pagamento de fatura | **Novo.** Fatura e pagamento como transferência | v2.1 |
| Débito sem conta | **Refeito.** Débito aponta para uma conta | v2.1 |

## Dívidas e planejamento

| Na v1 | Na v2 | Fase |
|---|---|---|
| Cadastro, pagamento, renegociação e parcelas | **Refeito.** Taxa obrigatória, status derivado, acordo registrado sem perder histórico (D11, D12, D20) | v2.1 e v2.2 |
| Simulador de quitação (avalanche e bola de neve) | **Refeito** com juros de verdade e novas estratégias (negativadas primeiro, críticas primeiro, híbrida) | v2.2 |
| Planejamento do mês (saldo previsto, ritmo, risco, recomendações) | **Refeito** no painel, com a mesma base de cálculo e hoje no fuso da família (D2) | v2.0 (básico) e v2.2 |
| Projeção de 6 meses com fixos | **Refeito.** Previsão por dia com recorrências, parcelas, faturas e dívidas | v2.2 |
| Fluxo de caixa diário | **Refeito** como previsão por dia | v2.2 |
| Simulador "e se" por categoria | **Depois** | Depois |
| Alertas inteligentes | **Depois** | Depois |
| Não havia simulador de compra | **Novo.** Custo real, melhor cartão, impacto no limite e no mês | v2.2 |
| Não havia ordem de pagamento | **Novo** | v2.2 |
| Não havia indicadores de saúde | **Novo** | v2.2 |
| Não havia lembretes de obrigações anuais | **Novo** | v2.2 |

## Métricas, orçamento e metas

| Na v1 | Na v2 | Fase |
|---|---|---|
| Métricas por categoria e tendência | **Refeito** no painel de análise, resumido com detalhe ao tocar | v2.0 (básico) |
| Estatística por usuário | **Depois** | Depois |
| Orçamento por categoria e mês | **Depois**, copiando do mês anterior | Depois |
| Metas de economia com soma não atômica | **Refeito.** Aporte é um registro e o total é a soma (D15), ligadas a conta ou investimento | v2.3 |
| Investimentos | **Novo.** Versão manual | v2.3 |

## Famílias, convites e segurança

| Na v1 | Na v2 | Fase |
|---|---|---|
| Board com dono e membros iguais | **Refeito.** Família com papéis dono, editor e leitor | v2.0 |
| Remover membro, impedindo remover o dono | **Refeito** (D17) | v2.0 |
| Convite por e-mail e por código | **Refeito.** E-mail só com e-mail verificado, código com aprovação do dono, expiração, sem duplicidade (D14) | Depois da v2.0 |
| Excluir board em lotes, deixando órfãos | **Refeito.** Exclusão em cascata ou arquivamento (D10) | Depois da v2.0 |
| Notificações no sino | **Depois** | Depois |
| Navegador falando com o banco para leitura | **Removido.** O navegador só fala com a API | v2.0 |
| Limite de requisições em memória | **Refeito.** Limite compartilhado quando a API for aberta a mais usuários (D13) | Depois |
| Histórico de alterações inexistente | **Novo.** Auditoria de lançamentos e pagamentos (D20) | v2.0 |
| Idiomas pt, en, es | **Removido** por enquanto. Só pt-BR | v2.0 |

## O que não volta

Migração dos dados da v1 foi cancelada. A v2 começa do zero e a v1 continua existindo só como referência.
