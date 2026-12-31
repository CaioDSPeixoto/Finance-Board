# Metas, preferências do dono e estado do projeto

> A numeração v2.x abaixo representa o planejamento original. Consulte o [histórico por fase](historico-de-entregas.md) para verificar entregas posteriores.

## Objetivo

Uma ferramenta de finanças **simples**: uma visão resumida de tudo, com a possibilidade de abrir o detalhe, e lançamento rápido. Ela substitui o módulo Financeiro da v1, mantém o que a v1 fazia de útil (ver `paridade-com-a-v1.md`), corrige os defeitos conhecidos (ver `requisitos-herdados-da-v1.md`) e acrescenta o que faltava: cartão com fatura e limite, simulador de compra, ordem de pagamento, plano de dívidas e investimentos manuais.

## Como o dono quer que seja

Estas são preferências declaradas pelo dono do projeto. Valem como critério de decisão quando um detalhe não estiver especificado.

**Uso**
- Funciona no celular e no computador. O celular é o uso principal para lançar.
- Lançar tem que ser simples e rápido: poucos toques, valor primeiro, o resto com padrão sensato.
- Resumo na tela inicial, com detalhe ao tocar. Nada de tela cheia de números.
- Categoria e cartão vêm preenchidos por recomendação (último usado, exceto se o cartão estiver no limite). Lançar sem categoria é permitido, com aviso para classificar depois.
- No celular, deslizar o lançamento para pagar (futuro).
- Pagar conta com cartão mostra o custo real e pede confirmação se passar de um teto mensal definido pelo usuário.

**Dados**
- Só lançamento manual. Sem integração com bancos (Open Finance) e sem WhatsApp.
- No futuro, um chat com IA para tirar dúvidas, consultar histórico e saldos e sugerir. Ele só lê, e qualquer gravação pede confirmação.
- Nomes simples e diretos na tela e no código, sem jargão nem metáfora.
- Começa do zero. Os dados da v1 não são migrados.
- Dinheiro sempre claro: o app diz de qual olhar vem cada número (competência ou caixa).

**Compartilhamento**
- Hoje usa só o dono, mas a v2 já permite convidar outras pessoas.
- Papéis: dono (gerencia e apaga), editor (lança, edita e paga, não apaga) e leitor (só vê). Áreas sensíveis ficam ocultas para o leitor por padrão (futuro).
- Só o dono apaga.

**Engenharia**
- Back-end separado. Toda conexão com banco e chaves parte dele. O front só fala com a API.
- Repositório público: nenhum dado pessoal, chave ou segredo entra nele.
- Sem testes automatizados por enquanto, só validação manual e o teste de ponta a ponta local (que fica fora do repositório).
- Produção só com aprovação explícita. O desenvolvimento usa um projeto Firebase separado.

## Estado das fases

| Fase | Escopo | Estado |
|---|---|---|
| **v2.0 Base** | Login, família, papéis, contas, categorias, lançamentos, pagamentos, estorno, adiamento, exclusão, resumo, consulta de versão | **Implementada**: API e front (início, lançamentos, menu com contas, contas fixas e família, botão Lançar). Validada pelo teste de ponta a ponta da API (177 casos) contra o Firestore de desenvolvimento |
| v2.0, contas fixas | Contas e entradas fixas com geração de 12 meses, valor aproximado confirmado ao pagar, editar, pausar, retomar e encerrar | **Implementada**, validada no teste de ponta a ponta |
| v2.0, famílias e convites | Trocar e criar família, membros com papel, convite por código ou link (24 horas, uso único), cadastro só pelo convite, sair e excluir família | **Implementada**, validada no teste de ponta a ponta |
| v2.0, conta Padrão e telas | Conta Padrão em toda família para o que é lançado sem conta, um único Saldo no Início, navegação Início, Lançamentos e Menu, textos e cores centralizados | **Implementada**. A conta Padrão está validada no teste de ponta a ponta da API; as telas só compilam e geram build, falta uso em navegador |
| v2.0, resumo do mês | Entradas, saídas, sobra ou falta e saldo previsto no fim do mês no Início, contando contas fixas e faturas | **Implementada**. Validada no teste de ponta a ponta da API; a tela só compila e gera build |
| v2.0, ajustes de uso | Transição ao trocar de família, sugestões de categoria e descrição pelo uso, sino de notificações, emissor e bandeira do cartão com a marca, metas com plano mês a mês | **Implementada**. API validada no teste de ponta a ponta (177 casos) e telas testadas no navegador com dados de desenvolvimento |
| v2.0, itens que faltam | Atalhos, histórico visível na tela | **Pendente** |
| **v2.1 Cartões** | Cartão, fatura, limite comprometido, parcelamento no cartão, pagamento de fatura, teto mensal de crédito, alertas | **Em parte**: cartão com titular e limite, compra à vista ou em até 24 parcelas, fatura por mês, pagamento total ou parcial com juros e crédito, estorno. Validado no teste de ponta a ponta da API (177 casos); as telas só compilam e geram build. Teto mensal, alertas e pagamento de conta no cartão foram adicionados nas fases 2 e 2.1. Falta limite extra |
| **v2.2 Decisão** | Simulador de compra, ordem de pagamento, plano de dívidas, previsão por dia, saúde financeira, lembretes anuais, modo reestruturação | Não iniciada |
| **v2.3 Investimentos** | Aplicações, movimentações, valor atual manual, reserva, patrimônio, metas ligadas | Não iniciada |

A ordem importa: a v2.2 depende de fatura (v2.1) e de pagamentos e contas (v2.0).

## Fase 3 — Experiência do usuário e identidade visual

Esta fase do plano de evolução é independente da numeração das versões v2.x. Consulte o [levantamento da fase 3](fase-3.md#levantamento-consolidado).

- [x] Criar um mascote original que represente o Finance Board. Definir nome, personalidade, voz, silhueta e expressões.
- [x] Desenhar o mascote e a identidade visual em conjunto. Avaliar uma reformulação completa da marca e das telas, se necessária.
- [x] Prototipar como ele acompanha o usuário entre telas, dá dicas e sugere próximos passos com base no contexto.
- [ ] Confirmar instalação e reconhecimento do ícone em aparelhos físicos. Os PNGs e o manifesto já fazem parte da PWA.

Os exemplos e critérios de aceite estão em [Mascote e identidade visual](experiencia-de-uso.md#mascote-e-identidade-visual).

## Pendências de publicação

- Hospedagem: a API e o front ficam na Vercel. A configuração está pronta (repasse de `/api/*` para `api-seven-mu-56.vercel.app`), e os dois projetos já foram criados na Vercel, mas a API ainda falha ao iniciar e o repasse do cookie não foi confirmado. Passo a passo no `README.md`.
- Projeto Firebase de produção ainda não existe.
- Sem licença por decisão atual (todos os direitos reservados por padrão). Reavaliar antes de aceitar contribuições.
- Regras do Firestore (`firestore.rules` com negação total) ainda precisam ser versionadas.

## Decisões em aberto

Estão listadas em `decisoes.md`, na seção "Em aberto".

## Mapa da documentação

| Quero saber | Abrir |
|---|---|
| O que o produto faz e por quê | `produto.md` |
| Como a tela deve se comportar | `experiencia-de-uso.md` |
| Como o sistema é construído | `arquitetura.md` |
| Como os dados são guardados | `modelo-de-dados.md` |
| Por que escolhemos assim | `decisoes.md` |
| O que a v1 fazia | `legado-v1/especificacao-v1.md` |
| O que da v1 virou o quê | `paridade-com-a-v1.md` |
| Defeitos da v1 e o comportamento correto | `requisitos-herdados-da-v1.md` |
| Ideias que surgiram e seu destino | `legado-v1/ideias-e-melhorias.md` |

## Guardei no mês atual

Em Lançar rápido ou Lançamentos, selecione Guardei, escolha a meta ou reserva e confirme o valor e a conta de origem. O aporte usa o pagamento da meta com a data de hoje no fuso familiar. É necessário ter permissão de pagamento e exibir valores. O atalho em Lançamentos independe dos filtros. A opção de configurar a reserva leva a Metas.

Metas sem prazo aceitam novos aportes até o valor restante do objetivo, mesmo após atingir a sugestão do mês. Metas com prazo respeitam o saldo da parcela mensal. O botão de salvar agora acompanha a rolagem do formulário para deixar os campos acessíveis com altura reduzida.

Validação com Auth e Firestore locais, dados fictícios e Edge. Dois aportes de R$ 25 e R$ 10 na mesma reserva totalizaram R$ 35. Conferência visual em 360 × 395 (altura reduzida simulando teclado) e 1366 × 768. Sem teclado físico Android ou testes unitários.

## Sugestão mensal personalizada

Na reserva ou em uma meta sem prazo, mantenha o alvo total em reais. Em Sugestão de aporte mensal, selecione valor fixo ou porcentagem de uma ou várias entradas fixas. A previsão considera a soma dos lançamentos selecionados no mês, mesmo que ainda não tenham sido recebidos. Use Guardei para confirmar cada aporte. Veja [cenários e limites da versão 1.10.7](evolucao-1.10.5-a-1.10.7.md).
