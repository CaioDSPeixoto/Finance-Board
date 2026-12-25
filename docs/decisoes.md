# Registro de decisões

> As decisões sobre papéis fixos, aparência e funcionalidades planejadas que divergem do [histórico de entregas](historico-de-entregas.md) foram substituídas pelas regras ali registradas. As entradas anteriores preservam o contexto.

Cada decisão tem o motivo e o que foi rejeitado. Quando uma decisão mudar, registre a nova aqui e marque a antiga como substituída, em vez de apagar.

## Produto

| Decisão | Motivo | Rejeitado |
|---|---|---|
| Começar do zero, sem migrar dados da v1 | O dono é o único usuário e a v1 está desatualizada. Migrar exigiria converter o modelo de parcial e movido para pagamentos | Migração com conferência de saldo por mês |
| Só lançamento manual | Simplicidade e custo | Open Finance, WhatsApp |
| Chat com IA planejado para depois da v2: tirar dúvidas, consultar histórico e saldos, sugerir. A IA é mais um cliente da API (mesmas rotas e papéis), começa só lendo, e qualquer gravação exige confirmação na tela. A chave do provedor fica só no back-end | Pedido do dono. As rotas novas já devolvem nomes claros, totais calculados e filtros por período para facilitar | IA que grava sozinha, IA acessando o banco direto |
| Contas fixas geram as contas dos próximos 12 meses, e o Início completa a janela | Sem agendador externo e sem custo extra | Projeção sem gravar (não dá para pagar o que não existe) |
| O editor pode pausar, retomar, encerrar e reabrir contas fixas. Só o dono exclui o fixo | Tudo é reversível pela tela e os lançamentos retirados ficam no histórico | Restringir pausar e encerrar ao dono |
| Resumo na tela inicial com detalhe ao tocar | Pedido de uso simples | Telas densas por aba, como na v1 |
| O Início mostra um único **Saldo**, somando todas as contas. O valor de cada conta fica na tela Contas | Pedido do dono: um número que centraliza tudo, com detalhe só quando quiser | Lista "Saldo das contas" no Início |
| Toda família tem a conta **Padrão**, que recebe o que é pago ou recebido sem escolher conta e entra no saldo | Lançar sem conta continua valendo, mas o dinheiro aparece em todos os totais | "Sem conta" fora do saldo |
| Navegação com Início, Lançamentos e Menu, botão Lançar em pílula acima da barra, e Contas, Contas fixas e Família como itens do Menu | Pedido do dono: o "Mais" com formulários soltos ficou confuso | Aba "Mais" com tudo na mesma tela |
| O cartão pertence à família e tem um titular escrito à mão ("meu", "da Ana", "da família"). Todos os membros veem todos os cartões | Pedido do dono: três cartões, um de cada pessoa e um da família | Cartão pessoal escondido dos outros, titular ligado a um membro |
| Compra no cartão em até 24 parcelas, cada uma na fatura do seu mês, sem mexer no saldo até a fatura ser paga | Pedido do dono | Debitar a compra na conta na data da compra |
| Pagar a fatura toda com valor diferente do total do app: a mais vira juros, a menos vira crédito com aviso | O valor que sai da conta é o que vale. O aviso pega compra que o banco estornou e o app não | Recusar o pagamento com valor diferente |
| Pagar só uma parte (por exemplo, o mínimo) leva o restante para a fatura seguinte. Os juros entram quando a próxima fatura for paga com o valor do banco | Pedido do dono: o usuário informa quanto pagou e o app calcula o juro pela diferença | Criar uma dívida separada para o restante, pedir a taxa ao usuário |
| Cada fatura é um registro próprio, com total, pago e restante guardados | Leitura barata da lista de cartões e do limite | Somar os lançamentos a cada leitura |
| O Início mostra o resumo do mês atual: entradas, saídas (contas, contas fixas e faturas do mês, sem o restante levado para a fatura seguinte), sobra ou falta, e o saldo previsto no fim do mês, que já conta o que está vencido e não foi pago ou recebido (até 365 dias para trás). Contas com valor aproximado entram pelo valor estimado até o valor real ser confirmado | Pedido do dono: as contas fixas precisam aparecer nos totais, e um único número diz se o mês fecha | Só o saldo de hoje e a janela de 7 dias |
| Menu > Família lista as famílias e abre uma tela separada para configurar a atual. O dono pode renomear a família | Pedido do dono: a tela única com troca, membros, convites e exclusão estava confusa | Tudo numa tela só |
| O convite tem Enviar link, Copiar link, Copiar código e Excluir convite, e o código pode ser digitado na tela de entrar ou em Família | Pedido do dono: o código gerado não tinha onde ser colado | Só o link |
| Excluir a família continua exigindo o nome digitado, agora numa janela de confirmação | Escolha do dono: a exclusão tira a família de todos os membros | Confirmar só com dois toques |
| Cartão tem emissor (Santander, Inter, Nubank, Nomad, Havan, Mercado Pago, Caixa, Itaú ou outro) e bandeira, e aparece com a cor e o logo da marca | Pedido do dono: reconhecer cada cartão de relance. O dono escolheu logos oficiais; onde não há traçado público (Simple Icons), aparece a sigla | Só iniciais para todos, por serem marcas registradas |
| As cores das marcas ficam em `tema/marcasDeCartao.ts` e não mudam com a cor escolhida pelo cliente | A cor do banco identifica o cartão | Cores do tema |
| Sugestões da folha de lançar aprendem com os últimos 90 dias da família inteira | Recomendação aceita: a família lança as mesmas coisas | Contagem por pessoa |
| Notificações só dentro do app, calculadas na API: atraso, vencimento em até 3 dias e limite a partir de 80%. "Visto" fica guardado no aparelho | Recomendação aceita. Aviso no celular com o app fechado fica para depois | Envio por push, prazos configuráveis agora |
| Meta cria uma conta de reserva e, todo mês, um lançamento "guardar" com o valor sugerido. O que for pago (inteiro ou em parte) passa da conta de origem para a da meta; o que faltar é recalculado nos meses seguintes | Pedido do dono | Registrar o guardado só na meta, sem conta; tirar o valor do saldo |
| A sugestão do mês é a base (falta dividida pelos meses) ajustada pela folga do mês contra a média dos 3 meses anteriores, entre 50% e 150% | Mês apertado sugere menos, mês folgado sugere mais, sem chegar a zero nem a valor impossível | Valor fixo por mês |
| Textos e cores das telas ficam em um lugar só (`textos/` e `tema/` no front), e a paleta padrão do Tailwind fica desligada | Pedido do dono: permitir outros idiomas e cores escolhidas pelo cliente. Detalhes em `padronizacao-de-textos-e-cores.md` | Texto e cor escritos em cada tela |
| Lançamento sem categoria é aceito e vai para "sem categoria", com aviso | Lançar rápido vem antes de classificar | Obrigar categoria |
| 18 categorias padrão, algumas marcadas como essenciais | Capacidade de pagamento do plano de dívidas depende de saber o que é essencial | Categorias vazias |
| Categoria padrão e cartão padrão por recomendação | Menos toques ao lançar | Formulário sempre em branco |
| Papéis: dono, editor, leitor. Só o dono apaga e gerencia | Segurança com mais de uma pessoa | Todos os membros iguais, como na v1 |
| Áreas sensíveis ocultas ao leitor por padrão (futuro) | Privacidade dentro da família | |
| Investimentos só manuais, na v2.3 | Sem custo de integração | Cotações automáticas e renda variável com preço médio |
| Modo reestruturação e ordem de pagamento entram na v2.2 | Diferencial do produto para quem está endividado | |
| Teto mensal de crédito para pagar contas, com confirmação (v2.1) | Evita aumentar a dívida sem perceber | |

## Regras de negócio

| Decisão | Motivo |
|---|---|
| Dinheiro em centavos inteiros | Corrige D6 e D27 |
| Vencimento é data `AAAA-MM-DD`, sem hora, no fuso da família | Corrige D2 |
| Competência e vencimento são datas separadas | Corrige D28 |
| Pagamento é registro. O valor em aberto é sempre derivado | Corrige D3 e D5 |
| Estorno não apaga o pagamento: marca como estornado e registra o estorno | Trilha de auditoria (D19, D20) |
| Adiar muda só o vencimento, sem status "movido" | Corrige D4 |
| Saldo da conta é guardado em `efeitosAcumuladosCentavos` e atualizado por incremento na mesma transação do pagamento ou estorno | A soma por consulta exigia índice composto e um custo de leitura proporcional ao histórico |
| Idempotência por cabeçalho `Idempotency-Key` em criação e pagamento | Toque duplo e nova tentativa depois de falha de rede não duplicam |
| Cada família tem um contador `versao`. O front consulta a cada 20 segundos e recarrega quando muda | Atualização entre aparelhos sem WebSocket |

## Arquitetura

| Decisão | Motivo | Rejeitado |
|---|---|---|
| Firebase (Firestore e Auth), acessado só pelo back-end com o Admin SDK | Reaproveita o que o dono já conhece e tem custo baixo | Banco relacional, listeners do Firestore no navegador, WebSocket |
| Back-end Node 24, TypeScript 5.9, Hono e `@hono/zod-openapi`, na Vercel | Um só idioma nos dois lados e contrato OpenAPI gerado | Python com FastAPI, .NET |
| TypeScript fixado em 5.9 | A versão 7 quebra o gerador de tipos do OpenAPI | |
| Front React 19, Vite, PWA, TanStack Query, React Router e Tailwind. Sem SDK do Firebase | O front só conhece a API | |
| Um repositório com dois projetos (`apps/api`, `apps/web`) e `contrato/openapi.json` | A API gera o contrato e o front gera os tipos a partir dele | Dois repositórios |
| Sessão por cookie `sessao` httpOnly, SameSite Lax, 14 dias | Segurança básica sem guardar token no navegador | Token em armazenamento local |
| Login pelo servidor, via REST do Identity Toolkit, e `createSessionCookie` | O navegador nunca recebe a chave do Firebase | Login pelo SDK no navegador |
| Proteção contra CSRF comparando a origem exata | Cookie de sessão exige | |
| O front repassa `/api/*` para a API (rewrite da Vercel) | Cookie de mesma origem sem domínio próprio | Domínio próprio |
| Projeto Firebase de **desenvolvimento** `finance-board-c8563` para todos os testes | Nunca testar contra produção | |
| Convite por **código ou link**, gerado só pelo dono, com o papel escolhido (editor ou leitor). O código **vale 24 horas, serve para uma pessoa e dá acesso direto**, sem aprovação | Pedido do dono: simples de usar pelo WhatsApp, e o uso único com prazo curto limita o estrago se o link vazar | Aprovação do dono depois do uso (decisão anterior, substituída), convite por e-mail |
| Cadastro de conta só pelo link ou pelo código de um convite válido (o código é digitado em "Recebi um convite", na tela de entrar). Não há cadastro aberto | Ninguém de fora cria conta no app | Cadastro aberto, contas criadas à mão no console |
| Com um código válido, o cadastro avisa quando o e-mail já tem conta ("entre com ela") | O link vai para alguém conhecido, e o aviso evita criar conta duplicada. Quem não tem código não consegue testar e-mails | Mensagem genérica para todo erro de cadastro |
| Código de convite com 12 caracteres e limite de 20 tentativas por hora por origem nas rotas públicas | Torna inviável adivinhar um código ativo | 8 caracteres sem limite |
| A tela abre na última família escolhida no aparelho, e dá para trocar, criar outras ou entrar com código em Menu > Família | Um login pode ter várias famílias | Abrir sempre a primeira da lista |
| Só o dono exclui a família, digitando o nome para confirmar. A exclusão é lógica: os membros perdem o acesso e os convites deixam de valer | Evita apagar por engano e preserva os dados | Apagar de verdade |
| Sem testes automatizados por ora | Decisão do dono | |
| Repositório público sem dados pessoais, chaves ou `.env` | Segurança. O `.gitignore` bloqueia `.env*`, chaves, `exports/` e `docs/perfil-pessoal*` | |

## Em aberto

| Pergunta | Recomendação, se houver |
|---|---|
| O editor pode criar conta bancária? | Sim, porque lançar depende de conta |
| O editor pode desfazer um lançamento e por quanto tempo? Hoje só o dono desfaz | |
| Qual licença o repositório terá? Por enquanto **nenhuma**, ou seja, todos os direitos reservados por padrão. Reavaliar antes de pedir contribuições ou reuso | MIT, se o dono quiser permitir reuso |
| Qual projeto Firebase de produção usar e quando criar | Antes do primeiro uso real |
| Quais telas mostram os dois olhares (competência e caixa)? | |
| Idiomas além do pt-BR | As telas já leem os textos de um módulo por idioma; falta decidir quais idiomas e onde o usuário escolhe |
| Onde guardar as cores escolhidas pelo cliente (por usuário ou por família) | |
| Chat com IA: qual provedor, custo por mês e aceite de enviar dados financeiros a um serviço externo | Decidir antes de implementar |
| Canais de notificação além do app | |

## Atualização de permissões, valores e exportação

- O dono configura as ações de cada membro e convite. Editor e leitor permanecem para compatibilidade. Editores antigos mantêm as ações anteriores. A exportação exige concessão explícita, exceto para o dono. Exclusões e gestão de membros continuam com o dono. A opção de notificações é administrada pelo dono.
- Digitar 20 significa R$ 20,00. A vírgula separa os centavos. A compra no cartão compromete o limite pelo valor integral. Pagar fatura usa a conta escolhida e libera o limite correspondente.
- Menu > Exportar dados da família gera JSON sem criptografia após validar a senha. A API registra a geração em usuarios/{uid}/exportacoes. Inclui registros financeiros, mesmo os excluídos logicamente, com índice mensal dos ativos e meses futuros já cadastrados. Não inclui credenciais, chaves, convites ou histórico administrativo. A exportação lê as coleções financeiras e consome a cota do Firestore proporcionalmente ao volume.
