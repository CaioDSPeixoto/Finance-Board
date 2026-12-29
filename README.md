# Finance Board

Ferramenta pessoal e familiar de controle financeiro: contas a pagar e receber, cartões com fatura e limite, plano de pagamento, saúde financeira e investimentos. O foco é ser simples de usar e dizer com clareza o que fazer em seguida.

O código é de uso pessoal. Não há licença: todos os direitos ficam reservados ao autor.

## Estado do projeto

Consulte o [histórico de entregas e decisões](docs/historico-de-entregas.md) e o [manual visual da Caju](docs/caju/README.md). Os registros descrevem o código local. A publicação e a instalação em aparelhos físicos ainda precisam de confirmação.

| Área | Disponível |
|---|---|
| Acesso | Login, sessões, recuperação, famílias, convites e permissões por ação |
| Dia a dia | Contas, categorias, lançamentos, recorrências, pagamentos totais e parciais, estornos, adiamento, histórico e lixeira de avulsos |
| Crédito | Compras em até 24 parcelas, limite, faturas, pagamento, conferência e tetos mensais |
| Planejamento | Metas, reservas, extratos, transferências, ajustes, projeção de 12 meses e avisos internos |
| Dados | Exportação autorizada com senha e registro da operação, reconciliação offline |
| Identidade | Caju, guia opcional, dicas contextuais, temas e ícones da PWA |

Para propostas futuras, consulte o [plano de produto](docs/produto.md).

## Estrutura

```
apps/api       Back-end (Node, TypeScript, Hono). Única peça com chaves e acesso ao banco.
apps/web       Front-end (React, Vite, PWA). Só fala com a API.
contrato/      OpenAPI gerado pela API; o front gera seus tipos a partir dele.
docs/          Documentação de produto, experiência de uso, arquitetura e dados.
```

## Documentação

[Identidade visual e mascote Caju](docs/fase-3.md)

Veja [Estabilização das fases 1.1 e 2.1](docs/estabilizacao.md) para o escopo atual, índices necessários e conferência local.

| Documento | Para quê |
|---|---|
| `docs/produto.md` | O que o produto faz, regras de cálculo, fases e critérios de aceite |
| `docs/experiencia-de-uso.md` | Como as telas devem se comportar (lançar em poucos toques, resumo primeiro) |
| `docs/padronizacao-de-textos-e-cores.md` | Onde ficam os textos e as cores do front, e como adicionar idioma ou tema |
| `docs/arquitetura.md` | Back-end separado, login, sessão, segurança, implantação na Vercel |
| `docs/modelo-de-dados.md` | Coleções do Firestore, regras de transação e API |
| `docs/requisitos-herdados-da-v1.md` | Defeitos da versão anterior que a v2 precisa evitar |
| `docs/metas.md` | Objetivo, como o dono quer o produto, estado de cada fase e mapa da documentação |
| `docs/decisoes.md` | Decisões tomadas, o que foi rejeitado e o que está em aberto |
| `docs/paridade-com-a-v1.md` | O que a v1 fazia e o que a v2 faz no lugar |
| `docs/legado-v1/especificacao-v1.md` | Como a v1 funcionava, com regras de cálculo |
| `docs/legado-v1/ideias-e-melhorias.md` | Banco de ideias da análise e o destino de cada uma |

## Estabilidade e ambiente isolado

Veja [Fase 1](docs/fase-1.md) para iniciar com dados fictícios, conferir uma exportação offline e preparar o login por link necessário para a recuperação.

## Como rodar localmente

Prefira os [emuladores locais](docs/fase-1.md) para preservar a cota gratuita. Não rode testes unitários nem use o banco hospedado para validações.

### Configuração opcional com serviço hospedado

Pré-requisitos: Node 24 e um projeto Firebase **de desenvolvimento** com Authentication (e-mail e senha) e Firestore criados. Nunca aponte o ambiente local para um projeto de produção.

1. Prepare o projeto Firebase de desenvolvimento:
   - Crie o Firestore em **modo produção** (nega todo acesso de cliente). O arquivo `firestore.rules` na raiz tem a mesma regra e deve ser publicado nele (console do Firebase, ou `firebase deploy --only firestore:rules`). **Nunca publique esse arquivo no projeto do Retro-board (`retro-board-fa638`)**: ele nega tudo e derrubaria as salas do Retroboard.
   - Ative Authentication com e-mail e senha. **Não há tela de cadastro**: crie o usuário à mão, em Authentication > Usuários do console.
   - Gere a chave da conta de serviço e guarde o JSON fora do repositório.
   - Limpeza dos contadores de tentativas: a política de TTL do Firestore (Time-to-live, grupo `limitesDeTentativas`, campo `expiraEm`, adiamento zero) só pode ser criada com a cobrança ativada (plano Blaze). No plano gratuito (Spark) o console recusa com "billing disabled". Hoje o projeto fica sem ela: os contadores vencidos continuam no banco sem uso e o limite de tentativas funciona igual. Crie a política se o projeto passar para o Blaze.
2. Em `apps/api`, copie `.env.example` para `.env` e preencha todas as variáveis. **Não há valores padrão no código**: se faltar algo, a API não sobe.
   - `FIREBASE_SERVICE_ACCOUNT_KEY_BASE64`: a chave da conta de serviço em base64 (guarde o JSON fora do repositório).
   - `FIREBASE_WEB_API_KEY`: a chave de API da Web do projeto (restrita por API, não por referenciador HTTP).
   - `PROJETO_FIREBASE_ESPERADO`: o ID do projeto; a API se recusa a iniciar se a chave for de outro projeto.
   - `SEGREDO_DO_LIMITE_DE_TENTATIVAS`: texto aleatório de pelo menos 32 caracteres, diferente em cada ambiente (por exemplo, `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Protege a origem guardada no limite de tentativas.
   - `SEGREDO_DAS_CHAVES_DA_SESSAO`: texto aleatório de pelo menos 32 caracteres, diferente em cada ambiente (gere como o de cima). Tranca a chave da pessoa dentro do cookie da sessão. Trocar o valor obriga todo mundo a entrar de novo.
   - `SEGREDO_DA_RECUPERACAO`: outro texto aleatório de pelo menos 32 caracteres, diferente dos dois de cima. Entra na trava da recuperação pelo nome da mãe ou do pai. **Nunca troque nem perca este valor**, senão ninguém recupera a conta.
   - `ADMINISTRADORES_DO_SISTEMA`: e-mails dos administradores, separados por ponto e vírgula (`a@x.com;b@y.com`). Eles veem todos os usuários, dão a permissão de convidar e bloqueiam contas. Esses e-mails não podem ser cadastrados por convite, então cada administrador precisa ter a conta antes de entrar na lista.
3. Em `apps/web`, copie `.env.example` para `.env`.
4. Instale e rode, cada um em um terminal:
   ```
   cd apps/api && npm install && npm run dev
   cd apps/web && npm install && npm run dev
   ```
5. Abra `http://localhost:5173`. O front repassa `/api/*` para a API local, como a implantação fará.

Comandos úteis: `npm run typecheck` (api e web), `npm run build` (web), `npm run contrato` (api gera o contrato; web gera os tipos).

## Implantação na Vercel

São dois projetos da Vercel a partir deste repositório. **Nenhum deploy foi feito ainda**, e o passo 4 abaixo só se confirma no ar.

1. **Projeto da API.** Importe o repositório com **Root Directory** `apps/api`. O endereço que a Vercel der ao projeto precisa estar no `destination` de `apps/web/vercel.json` (hoje `https://api-seven-mu-56.vercel.app`). Esse nome não pode ser suposto: confira o endereço real depois de criar o projeto. A Vercel detecta o Hono pelo `src/index.ts` (preset Hono, sem comando de build). Node 24.
2. **Variáveis da API** (Settings > Environment Variables, todas obrigatórias, sem valor padrão no código). Use `apps/api/.env.example` como lista. Em produção: `COOKIE_SEGURO=true`, `ORIGEM_PERMITIDA` com o endereço exato do front (sem barra no fim), `AMBIENTE` e `PROJETO_FIREBASE_ESPERADO` do projeto Firebase correspondente. `PORTA_LOCAL` só vale localmente.
3. **Projeto do front.** Importe o mesmo repositório com **Root Directory** `apps/web` (preset Vite). Não há variável obrigatória: `API_LOCAL_URL` só vale no `npm run dev`.
4. **Conferir no ar:** entrar com o usuário de teste e confirmar que o cookie `sessao` é gravado e enviado nas chamadas seguintes (o front repassa `/api/*` à API, então o navegador só vê um endereço).
5. **Limite de tentativas:** se o projeto Firebase do ambiente estiver no plano Blaze, crie a política de TTL em `limitesDeTentativas`, campo `expiraEm` (no plano gratuito ela não existe; veja o passo 1). Depois do deploy, abra um link de convite pelo celular no 4G e pelo computador no Wi-Fi: nos logs da API, os registros `origem_do_limite` das duas redes devem ter `marca` diferente. Se todas as marcas forem iguais, a API está vendo o IP do proxy e não o do cliente, e o limite precisa mudar de lugar.

A primeira implantação de um projeto novo vai direto para produção da Vercel. Antes dela, aponte as variáveis para o projeto Firebase certo: **só o de desenvolvimento existe hoje**. O plano gratuito (Hobby) é para uso pessoal e não comercial.

## Glossário

| Termo | Significado |
|---|---|
| Família | O espaço compartilhado onde ficam contas, lançamentos e membros. Uma pessoa sozinha também tem uma |
| Lançamento | Conta a pagar ou a receber, com vencimento e valor |
| Pagamento | Registro de que um lançamento foi pago (total ou parcial). O saldo em aberto é sempre derivado |
| Estorno | Desfaz um pagamento sem apagá-lo do histórico |
| Competência | Quando o gasto aconteceu (relatórios por categoria) |
| Vencimento | Quando o dinheiro sai ou entra (fluxo de caixa) |
| Taxa observada | Taxa efetiva mensal calculada pelos próprios lançamentos, quando o usuário só vê o total cobrado |
| Excedente | Parte do uso do cartão acima do limite, cobrada com juros mais altos |

## Decisões registradas

| Tema | Decisão |
|---|---|
| Banco e login | Firebase (Firestore e Authentication). Acesso **somente pelo back-end** |
| Back-end | Node com TypeScript e Hono, em projeto separado, na Vercel |
| Front-end | React com Vite, instalável (PWA), sem SDK do Firebase e sem chaves |
| Repositório | Um repositório, dois projetos (`apps/api`, `apps/web`) e o contrato |
| Sessão | Cookie `httpOnly`, 14 dias, com "sair em todos os aparelhos" |
| Chegada do navegador à API | O front repassa `/api/*` à API (mesma origem para o navegador) |
| Dinheiro | Inteiros em centavos, nunca decimais |
| Datas de vencimento | Texto `AAAA-MM-DD`, no fuso da família |
| Papéis | Dono apaga e gerencia; editor lança, edita e paga; leitor só vê |
| Lançamento sem categoria | Permitido; vira "Sem categoria" e o app lembra de classificar |
| Convites | Código ou link gerado pelo dono, vale 24 horas e uma pessoa, dá acesso direto. Conta nova só pelo link ou pelo código de um convite válido |
| Migração de dados da v1 | Não haverá; a v2 começa do zero |
| Testes automatizados | Fora do escopo por enquanto |
| Criptografia | Valores, nomes, descrições e o antes e depois do histórico ficam cifrados no banco com a chave de cada família. Só quem é membro abre os dados, durante a sessão. Quem esquecer a senha e não tiver configurado a recuperação, ou esquecer também o nome da mãe ou do pai, perde os dados |
| Administradores | E-mails em `ADMINISTRADORES_DO_SISTEMA`. Veem todas as contas, dão a permissão de convidar e bloqueiam contas. Só com o banco não leem os dados das famílias. Quem controla o banco e as variáveis de ambiente e sabe o nome da mãe ou do pai de alguém consegue abrir os dados dessa pessoa |

## Perguntas em aberto

1. **Offline no celular:** fila local de lançamentos enviados depois, com chave de idempotência. Entra na v2.0 ou depois?
2. **Atalhos de teclado no computador:** `N`, `Enter`, `Tab`, `Esc` e `Ctrl+Z` servem?
3. **Lembrete diário de lançar:** dentro do app, ou nenhum?
4. **Projeto Firebase de produção:** reaproveitar um projeto existente ou criar um só para este produto?
5. **Desfazer pelo editor:** janela de desfazer de 5 minutos para o que ele acabou de lançar.
6. **Cobertura da CSP em previews da Vercel:** a política restritiva bloqueia scripts externos da barra de comentários; confirmar se importa.
7. **Rewrite de `/api/*` na Vercel:** configurado para `api-seven-mu-56.vercel.app`. Se o projeto da API for recriado, atualizar o `destination` em `apps/web/vercel.json`. O repasse do cookie ainda precisa ser confirmado no ar.

## O que não vai neste repositório

Dados pessoais de quem usa o produto, chaves, arquivos `.env`, relatórios gerados e qualquer exportação de dados reais. O `.gitignore` já bloqueia os padrões comuns (`.env*`, chaves de conta de serviço, `exports/`).

- [Saúde financeira e validação das fases 3.4 a 4.5](docs/fase-4.md)

- [Estabilização e Radar da Caju](docs/fase-5.md)

- [Infraestrutura de IA da Caju, desativada por padrão](docs/fase-5-7.md)

## Fase 6.1 — Importar extrato

Em Menu → Importar extrato, selecione uma conta que não seja reserva. São necessárias as permissões de lançar e pagar. Aceita até 500 movimentos em 1 MB, em OFX bancário de uma conta em BRL ou CSV com Data, Descrição e Valor. Use DD/MM/AAAA ou AAAA-MM-DD, valores negativos para despesas e positivos para entradas. Exemplo:

    Data;Descrição;Valor
    10/01/2026;Mercado;-20,30

O arquivo permanece no navegador. Revise um mês de cada vez. Data e valor com sinal iguais geram aviso, inclusive para movimentos já registrados na conta. Essa comparação é uma heurística. Um novo carregamento do arquivo cria novas chaves. Revise também contas em aberto, transferências e faturas nas telas próprias. A opção Criar lançamento registra um movimento liquidado sem categoria. Conciliar dá baixa no lançamento existente e preserva sua categoria. Não importe movimentos já incluídos no saldo inicial.

Se houver interrupção, os itens já gravados permanecem na conta. Na mesma prévia, um reenvio usa a chave original de cada linha. Confira o extrato antes de recarregar o arquivo.

## Fase 6.2 — Conciliação de extratos

Em Menu → Importar extrato, escolha a conta e abra um CSV ou OFX bancário em reais. Também é possível colar o conteúdo de um [CSV de exemplo](docs/extrato-exemplo.csv). A revisão começa com todos os movimentos ignorados.

- Selecionar sem alertas propõe conciliar quando uma única pendência tem a mesma conta, data, descrição normalizada, tipo e valor em aberto. Propõe criar movimentos sem candidatos ou alertas.
- A busca usa os lançamentos do mês exibido, com até três dias de diferença. Um candidato com data ou título diferente ou sem conta definida exige escolha manual. Pendências de outro mês podem ficar fora da busca, especialmente na virada do mês.
- Valores estimados, metas e compras de cartão ficam fora das sugestões de baixa. Faturas, estornos e transferências identificados pelo texto precisam de revisão. Confira os casos sem correspondência antes de criar.
- A comparação de duplicidades usa data e valor com sinal na conta. Dentro do mês do arquivo também considera a referência OFX. Um aviso pode representar dois movimentos legítimos. Não há vínculo bancário permanente entre arquivos.
- A tela exibe quantos itens serão conciliados ou criados e a variação do saldo. Só a confirmação grava. A API valida a revisão e o saldo pendente na transação de pagamento. Uma mesma pendência não pode ser escolhida duas vezes no lote. Publique a API antes da interface para ativar a proteção de revisão.

Na validação local, o fluxo com CSV colado em 360 e 1280 px marcou Mercado para conciliação e o recebimento para criação. Cinema já constava na conta e a transferência ficou para revisão. O saldo passou de R$ 920,00 para R$ 999,70. O roteiro integrado também conferiu CSV, OFX, reenvio e conflito de revisão.

- [Fase 6.3 — Avisos push da Caju](docs/fase-6-3.md)

- [Fase 6.4 — Conquistas da Caju](docs/fase-6-4.md)

- [Fase 6.5 — Repositórios, modelo relacional e plano de migração](docs/fase-6-5.md)

- [Navegação e primeiros passos](docs/navegacao.md)

- [Fase 7 — Auditoria, navegação, primeiros passos e Início](docs/fase-7.md)
- [Fase 8 — Saúde financeira e fechamento mensal](docs/fase-8.md)
- [Fase 9 — Importação de extratos e faturas](docs/fase-9.md)

## Versões

Consulte o [histórico](CHANGELOG.md) e o [processo de publicação](docs/versionamento.md).

[Como iniciar o acompanhamento e registrar 13º e PPR](docs/acompanhamento-1.1.0.md)

[Etapas 1.1 a 1.5 e validação local](docs/evolucao-1.1-a-1.5.md)

[Conferência de saldo, atalhos e validação das etapas 1.6 e 1.7](docs/evolucao-1.6-a-1.7.md)

[Simulador, reserva e uso diário · 1.8.0](docs/inteligencia-caju-1.8.md)

## Android e Web Push

- [Avisos e preferências por aparelho · 1.8.2](docs/avisos-1.8.2.md)
- [APK, assinatura e domínio · 1.8.3](docs/android-1.8.3.md)
- [Instalação e validações mobile · 1.8.4](docs/mobile-1.8.4.md)

[Baixar o APK assinado da versão 1.8.4](https://github.com/CaioDSPeixoto/Finance-Board/releases/download/v1.8.4/Caju-1.8.4.apk) · [SHA-256](downloads/Caju-1.8.4.apk.sha256)
