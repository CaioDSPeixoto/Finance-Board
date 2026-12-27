# Fase 7 — Uso cotidiano

## 7.1 — Auditoria dos fluxos financeiros

A revisão percorreu saldo inicial, ajustes, transferências e estornos, pagamentos parciais, despesas levadas ao crédito, compras, limite anterior, fechamento e vencimento, parcelas, metas, assinaturas e projeções. Saldo disponível exclui reservas. A projeção parte do disponível e aplica apenas o restante em aberto. O gasto levado ao crédito entra pela fatura e a baixa não cria nova despesa. Transferências não são renda. O limite anterior vinculado a uma fatura não consome limite duas vezes.

Correções aplicadas

- A janela do Início inclui hoje até hoje + 7 dias e todas as faturas positivas com vencimento nesse intervalo, mesmo antes do fechamento. A situação da fatura continua visível. A lista não perde itens a partir do nono. Atrasos de despesas têm lista própria e usam o saldo pendente.
- Aportes de meses anteriores não reduzem novamente a projeção do mês. A meta recalcula a necessidade conforme o saldo reservado, como em Planejar.
- A soma de parcelas futuras exclui faturas identificadas como integralmente quitadas. Se houve baixa parcial ou rolagem, não há como atribuir a baixa a uma parcela específica. Para decisões de caixa usar o aberto da fatura.
- Não houve ampliação da janela de leitura do resumo. As novas listas reutilizam os documentos já carregados.

A conferência integrada local passou com nove vencimentos no mesmo dia, baixa parcial de R$ 5 em uma conta vencida de R$ 15, comparação entre resumo e plano e reconciliação da exportação. Também foram exercitados estornos, reservas, assinatura, crédito e reenvio de fatura. Não houve teste de todos os calendários ou combinações de permissões.

## 7.2 — Tarefas e filtros

- Lançamentos mantém mês, tipo e situação na URL para voltar da fatura sem perder a seleção. Limpar filtros preserva o mês. A busca de texto fica local. Faturas sem saldo aberto saem do filtro de pendências.
- Histórico e lixeira ficam abaixo dos resultados. Ações de salvar mostram se o movimento vai ficar em aberto, ser baixado, ser mensal ou usar o cartão.
- Os campos de limite e de disponível têm nomes acessíveis distintos. Os cabeçalhos admitem quebra de linha em telas estreitas.

A verificação de tipos da API e da interface e a compilação local passaram. O Vite mantém aviso de pacote acima de 500 kB.

## 7.3 — Configurar com a Caju

A criação da primeira família e das seguintes abre /comecar. A nova família entra no cache antes da navegação para evitar abrir um formulário no contexto da anterior. O Menu permite retomar. Acompanhamento e cadastro são opcionais, sem gravação ao pular. A lista depende das permissões. Leitores recebem atalhos de consulta.

Reutilizamos os formulários de conta, renda recorrente, despesa recorrente, cartão e meta. É possível repetir um cadastro antes de continuar. Faturas e parcelamentos abrem o cartão escolhido. O roteiro orienta a não repetir o que já entrou no saldo inicial ou numa fatura consolidada. Para retornar após usar o cartão, abra o assistente pelo Menu.

O navegador guarda a etapa por usuário e família, sem valores, nomes ou rascunhos. Salvar avança o ponto de retomada. Sair sem salvar descarta o formulário atual. Nenhuma permissão nova ou serviço externo.

## 7.4 — Início e decisões do mês

O Início separa saldo disponível, reservas e previsão mensal. A agenda destaca vencidos e o dia atual, com expansão para os demais itens e para sete dias. Hoje também faz parte do período de sete dias. Não some os dois blocos.

Abrir “Quanto sobra até o salário?” solicita o planejamento. O valor é o saldo disponível menos compromissos pendentes, inclusive atrasados, faturas, recorrências previstas e aportes até a data escolhida, inclusive. Não antecipa receitas. A data é manual, temporária e limitada ao horizonte do plano. Sem data, usa o fim do mês. A comparação considera despesas por mês de vencimento e sinaliza a falta de histórico. A previsão pode mudar com novos registros.

O plano expõe compromissos por dia, total comprometido por mês e despesas anteriores. Publicar a API antes da interface. Contrato OpenAPI e tipos atualizados. Sem novos índices ou migração de dados.

## Validação local

- Emuladores de autenticação e Firestore, com dados fictícios. Conferência integrada em apps/api/scripts/conferencia-local.mjs passou em duas execuções. Incluiu pagamentos parciais, cartões, lista acima de oito itens e reconciliação dos compromissos diários com os 12 meses.
- Navegador em 360 × 780. Criação de família, conta com R$ 1.000, saída e retomada na etapa 4, conclusão sem cartão, gasto pendente de R$ 75 e projeção de R$ 925. O aviso temporário de lançamento pode cobrir parte da simulação por instantes.
- Desktop. Gasto e Quitados resultaram em lista vazia. Limpar filtros restaurou o lançamento pendente e removeu a seleção da URL.
- TypeScript da API e web e build Vite concluídos. Aviso sobre pacotes acima de 500 kB após minificação. Sem testes unitários, acesso à produção ou publicação. A verificação visual foi amostral, sem percorrer todas as permissões e formulários.
