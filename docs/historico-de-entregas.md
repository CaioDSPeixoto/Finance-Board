# Histórico de entregas e decisões

As fases organizam as mudanças feitas após a revisão do Finance Board. Os números v2.x no [plano original](metas.md) agrupam funcionalidades por versão. Este registro complementa as [decisões anteriores](decisoes.md) e descreve o trabalho local até a primeira identidade da Caju.

## Correções de uso diário

| Problema | Decisão e efeito esperado |
|---|---|
| Saldo NaN e nomes ilegíveis | Tratar valores ausentes nos cálculos e entregar nomes de família e categorias decifrados à interface autorizada. Manter a proteção dos dados armazenados. |
| Digitação de dinheiro | Interpretar 20 como R$ 20,00. A vírgula separa os centavos. |
| Entrada e gasto parecidos | Usar a cor do tema para entrada e vermelho para saída, com gráficos ascendente e descendente para distinguir as ações também pela forma. |
| Navegação e sobreposição | Diferenciar os ícones de Lançamentos e Menu, destacar itens administrativos, alinhar avisos ao sino e colocar Lançar no cabeçalho móvel para liberar espaço. |
| Limite incorreto | Uma compra compromete limite. Pagar a fatura reduz o saldo da conta e libera o limite correspondente. Contar a compra e a quitação como despesas duplicaria o gasto. |

## Família e portabilidade

O dono tem acesso integral. A lista de permissões substitui a escolha de editor ou leitor na interface. A compatibilidade com papéis antigos preserva o acesso legado de edição e mantém a leitura sem poderes de alteração. Novas ações sensíveis exigem autorização explícita. Separar lançamento, edição, pagamento, compra, gestão de cartões, metas, notificações e exportação permite delegar tarefas sem conceder acesso amplo. Uma futura oferta paga ainda precisará de regras comerciais próprias.

A API deve conferir a autorização mesmo quando o botão está oculto. A exportação requer senha e deixa registro no histórico. O JSON reúne dados da família, contas, lançamentos, pagamentos, recorrências, compras, parcelas, cartões, faturas, vencimentos, metas e movimentações. Para análise por mês, preserve os vínculos entre registros e diferencie compra, vencimento e pagamento. O arquivo pode expor dados de outros membros. Guarde-o fora do repositório e revise o conteúdo antes de compartilhar com terceiros.

## Fase 1 e 1.1 · Segurança, integridade e custo

A [fase 1](fase-1.md) priorizou recuperação de acesso, revogação de sessões, permissões, proteção contra operações repetidas e conferência de dados. A recuperação usa link por e-mail e dados de recuperação. O limite de tentativas reduz abuso. Uma repetição da mesma operação não deve gerar outra cobrança.

A [estabilização](estabilizacao.md) exige a revisão do lançamento e o saldo aberto esperado na fatura. Uma tela desatualizada recebe HTTP 409 para evitar sobrescrever alterações de outra pessoa. A reconciliação lê uma exportação offline e aponta divergências para análise sem alterar os saldos.

## Fase 2 e 2.1 · Fluxo de dinheiro e planejamento

- Na [fase 2](fase-2.md), pagar parte de um lançamento mantém o restante em aberto. Se uma despesa de R$ 100 recebeu R$ 30 em dinheiro e os R$ 70 restantes foram financiados por R$ 75, a despesa total é R$ 105. Excluir a compra vinculada deve reabrir R$ 70. Na fatura parcial, o restante segue para a próxima fatura.
- Transferências debitam e creditam contas juntas. Resgates usam saldo de reserva. Ajustes exigem justificativa. Essas movimentações não devem inflar receitas ou despesas. O extrato permite rastrear os efeitos.
- A projeção de 12 meses considera registros existentes. O valor livre desconta compromissos sem antecipar receitas. O saldo projetado considera entradas em aberto. Tetos de crédito avisam sem bloquear compras. A conferência registra a diferença entre banco e sistema.
- O histórico permite filtrar eventos carregados. A lixeira restaura avulsos elegíveis. Parcelas, metas e recorrências têm vínculos próprios que impedem a restauração isolada. Veja as [restrições e regras de publicação](estabilizacao.md).

## Fase 3 · Identidade e ajuda contextual

O produto manteve o nome Finance Board. A Caju acompanha o usuário com orientações curtas e opcionais. O [manual visual](caju/README.md) preserva os originais, a paleta e as regras para novas poses. A [integração](fase-3.md) descreve as expressões, a privacidade e o guia. As sugestões usam regras locais sobre dados disponíveis. Não há envio automático a uma LLM para gerar as dicas.

## Evidências anteriores e limites

Nas verificações locais com usuários fictícios, a sessão revogada retornou 401, a ação sem permissão retornou 403 e a alteração concorrente retornou 409. A reconciliação da amostra não apontou divergências. No cenário medido, o processamento passou de 47 para 29 documentos. Essa contagem não mede faturamento nem garante o mesmo resultado em outras famílias.

A revisão visual usou Edge em 360, 390 e 1280 px com emuladores e cenários simulados. As [capturas](caju/README.md#exemplos-em-uso) registram os estados da Caju. As verificações anteriores não comprovam entrega de e-mail real, índices publicados ou instalação física da PWA. Antes de publicar, siga a [preparação da estabilização](estabilizacao.md) e confira a atualização dos ícones. Preserve a cota gratuita usando emuladores e dados fictícios. Não execute testes unitários.
