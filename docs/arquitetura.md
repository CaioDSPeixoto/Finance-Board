# Arquitetura: back-end separado, front sem acesso ao banco

**Decisão do usuário:** o back-end é separado. **Toda conexão com banco, todas as chaves e toda regra de negócio partem dele.** O front-end só fala com o back-end.
Este documento é a referência sobre quem lê e escreve no Firestore, autenticação e atualização da tela.

## 1. Visão geral

```
Celular / computador
        |
   Front-end (PWA)         só HTML, JS e chamadas HTTP. Sem chaves. Sem SDK do Firebase.
        |  HTTPS (mesma origem, ver seção 4)
   Back-end (API)          única peça com credencial. Valida sessão, papel e regra de negócio.
        |
   Firebase                Firestore + Firebase Auth. Nenhum acesso direto do front.
```

| Responsabilidade | Front-end | Back-end |
|---|---|---|
| Telas, gestos, formulários, formatação | sim | não |
| Teclado de valor, vírgula automática, estado da tela | sim | não |
| Cálculo de dinheiro, simuladores, previsão, saúde | **não** (só mostra) | **sim** |
| Validação de entrada | só para dar resposta rápida | **sim, a que vale** |
| Papéis, áreas visíveis, convites | só esconde botões | **sim, impõe** |
| Credenciais do Firebase, chave da API de login | **nunca** | **sim** |
| Sessão (cookie) | recebe e envia | emite e valida |
| Fila de lançamentos offline | guarda no aparelho | recebe depois, com chave de idempotência |

**Efeito:** o front pode ser trocado ou reescrito sem tocar em regra de negócio, e uma falha de segurança no front não expõe o banco.

## 2. O que a separação exclui

| Padrão comum em apps com Firebase | Nesta arquitetura |
|---|---|
| Front assina o Firestore para atualizar a lista em tempo real | **Não existe.** A lista atualiza por consulta à API (seção 6) |
| Regras do Firestore liberando leitura ao membro | **Não existem regras de leitura para o cliente.** As coleções ficam fechadas para qualquer acesso que não seja do back-end (`firestore.rules` nega tudo) |
| Login no navegador com o SDK do Firebase Auth | O **back-end** faz o login (seção 3). O navegador não tem o SDK nem a chave |
| "Áreas visíveis" filtradas por regra de leitura | **Filtradas pelo back-end** em cada resposta. O dado oculto nem sai do servidor |
| Cálculos em módulo compartilhado com o front | **Só no back-end.** O front envia dados e recebe resultado (inclusive simuladores) |
| Limite de requisições em memória | **No back-end**, com armazenamento compartilhado (seção 7). Planejado, ainda não implementado |
| Login e cookie de sessão pelo SDK no navegador | Fluxo próprio no back-end, com projeto Firebase e usuários próprios da v2 (nada é aproveitado da v1) |

## 3. Autenticação

Os usuários são os do Firebase Auth do projeto da v2 (e-mail e senha). O primeiro foi criado à mão no console; os demais entram pelo link de um convite, que é o único caminho de cadastro. **Só o back-end conversa com o Firebase Auth**.

| Fluxo | Como funciona |
|---|---|
| **Entrar** | `POST /api/auth/entrar` com e-mail e senha. O back-end chama a API REST do Firebase Auth (login por e-mail e senha) usando a chave web guardada **só no servidor**, valida o resultado, cria um **cookie de sessão** e devolve só os dados do usuário. A senha não é guardada |
| **Cadastrar** | `POST /api/auth/cadastrar` com e-mail, senha e o código de um convite válido. Cria o usuário no Firebase Auth, coloca na família do convite e já abre a sessão. Sem convite válido, não há cadastro |
| **Sair** | `POST /api/auth/sair` apaga o cookie e revoga a sessão. `POST /api/auth/sair-em-todos` revoga as sessões de todos os aparelhos |
| **Esqueci a senha** | `POST /api/auth/redefinir-senha`. O back-end pede ao Firebase o e-mail de redefinição. **Planejado, ainda não implementado** |
| **Quem sou eu** | `GET /api/eu`. Devolve usuário, famílias, papel e áreas visíveis |

**Sessão:** cookie `httpOnly`, `Secure` (em produção), `SameSite=Lax`, emitido pelo back-end, com validade de **14 dias** (o Firebase aceita até duas semanas). O botão "sair em todos os aparelhos" revoga a sessão.
**Verificação de e-mail:** convite por e-mail só pode ser aceito se o e-mail do usuário estiver **verificado**. Sem isso, alguém poderia se cadastrar com o e-mail de outra pessoa e entrar em uma família.
**Tentativas de login:** limite por IP e por e-mail no back-end, além da proteção do próprio Firebase.

## 4. Como o navegador chega ao back-end

O ponto delicado: se front e back-end ficam em endereços de sites diferentes, o navegador do celular pode **bloquear o cookie de sessão** (cookies entre sites diferentes são restritos, principalmente no Safari). Duas formas seguras:

| Opção | Como | Observações |
|---|---|---|
| **A. Mesmo domínio, subdomínios** | `app.seudominio.com.br` e `api.seudominio.com.br` | Mesmo site, cookie `SameSite=Lax` funciona. Exige **domínio próprio**. Endereços `*.vercel.app` são sites diferentes entre si e **não** servem para isso |
| **B. Front repassa as chamadas** | O projeto do front tem uma regra de reescrita: `/api/*` é encaminhada ao back-end. O navegador só enxerga um endereço | Não precisa de domínio próprio. O código do front não conhece o endereço real do back-end. **Conferir** que a Vercel repassa o cabeçalho de cookie da resposta (comportamento esperado de reescrita para origem externa) antes de fechar a opção |

Recomendo a **B** para começar sem custo e a **A** quando houver domínio. As duas deixam o front sem nenhuma chave.

## 5. Contrato da API

- **Contrato escrito primeiro**, em OpenAPI, no repositório (`contrato/openapi.json`). A API gera o contrato e o front gera seus tipos a partir dele. Muda o contrato, regeram-se os tipos com `npm run contrato`.
- Prefixo `/api`. Mudança incompatível entra como `/api/2`, sem renomear o que existe.
- **Dinheiro em centavos inteiros** (`valorCentavos`), datas `AAAA-MM-DD`, instantes em UTC com fuso informado.
- **Erros** com código estável e mensagem em português: `{ codigo, mensagem, campos? }`.
- **Idempotência:** toda criação aceita o cabeçalho `Idempotency-Key`. O toque duplo no celular e a fila offline não duplicam lançamento.
- **Paginação** por cursor nas listas. Mês é o recorte padrão.
- **Cada resposta já vem filtrada** por papel e áreas visíveis.
- Recursos: os da seção 8.1 de `modelo-de-dados.md`, mais os de autenticação desta página.

## 6. Atualização da tela sem Firestore em tempo real

Funções serverless não mantêm conexão aberta por muito tempo, então recomendo **consulta periódica barata**:
1. Cada família tem um **contador de versão** que sobe a cada escrita (na mesma transação).
2. O front consulta `GET /api/familias/{id}/versao` (leitura de um único documento) a cada 15 a 30 segundos **enquanto a tela está aberta** e ao voltar para o aplicativo.
3. Se a versão mudou, busca a lista de novo.
4. Depois das **próprias escritas**, o front já atualiza a tela com a resposta da API, sem esperar.

Esse contador é um ponto de escrita por família. O Firestore suporta cerca de uma escrita por segundo no mesmo documento, o que sobra para o uso previsto (uma família). Se um dia houver muita concorrência, troca-se por outro mecanismo.
Alternativa mais avançada, se quiser **tempo real de verdade**: um serviço de conexão contínua (SSE ou WebSocket) fora das funções serverless. É uma peça a mais para hospedar. Só vale se a consulta periódica incomodar.

## 7. Segurança

- **Segredos só no back-end:** conta de serviço do Firebase, chave web da API de login, segredo de sessão, credencial do armazenamento de limite de requisições. Nada disso em variável pública do front. O front só leva, no máximo, o endereço do back-end (e com a opção B, nem isso).
- **Firestore fechado ao cliente:** coleções da v2 sem regra de acesso para usuários finais. Quem acessa é a conta de serviço do back-end.
- **CORS:** na opção B nem existe (mesma origem). Na opção A, só o domínio do front, com credenciais.
- **Proteção contra requisição forjada (CSRF):** cookie `SameSite=Lax`, verificação do cabeçalho `Origin` em toda escrita e exigência de cabeçalho próprio nas chamadas de escrita.
- **Validação de entrada** no back-end em todo recurso: tipos, limites de tamanho, ids da mesma família, valor inteiro positivo.
- **Autorização em duas camadas:** papel (dono, editor, leitor) e área visível. Dívidas, investimentos, saúde e salário do FGTS passam por checagem de área em cada resposta.
- **Limite de requisições** por usuário e ação em armazenamento compartilhado (as funções serverless não compartilham memória). Planejado, ainda não implementado. Na v2.0 recomendo contador no Firestore. Se virar gargalo, trocar por Redis gerenciado.
- **Registros (logs):** estruturados, com id de requisição. **Nunca** gravar senha, token, cookie, valores de salário ou saldos.
- **Dependências:** auditoria automática de vulnerabilidades no pipeline.
- **Backups:** exportação do Firestore antes de migrações e periodicamente (inclui todas as coleções da v2).

## 8. Ambientes e implantação

| Peça | Onde | Observação |
|---|---|---|
| Front-end (PWA) | Vercel, projeto próprio | Variáveis públicas: nenhuma obrigatória |
| Back-end (API) | Vercel, projeto próprio (funções serverless) | Variáveis secretas só aqui |
| Banco e login | Projeto Firebase próprio da v2: um de desenvolvimento (`finance-board-c8563`) e um de produção, ainda não criado | Firestore em modo produção, com `firestore.rules` negando todo acesso de cliente |

- **Ambientes:** o desenvolvimento usa um projeto Firebase separado do de produção, e nenhum teste aponta para produção. A API se recusa a iniciar se a chave da conta de serviço for de outro projeto que o informado em `PROJETO_FIREBASE_ESPERADO`.
- **Repositório:** um só, com duas aplicações (`apps/api`, `apps/web`) e o contrato (monorepo), para manter front e API alinhados.
- **Estratégia de entrega:** não há migração nem uso em paralelo com a v1. A v2 começa do zero.

## 9. Ajuste da experiência de uso (`experiencia-de-uso.md`)

- A **fila offline** do celular guarda o lançamento no aparelho e envia à API quando voltar a conexão, com `Idempotency-Key`. Se o back-end recusar (regra de negócio ou papel), o lançamento fica marcado "precisa de atenção" com o motivo.
- O **resumo do Início** vem de **uma única chamada** (`GET /api/familias/{id}/resumo`), já calculada no back-end. A tela fica rápida e o front não repete conta nenhuma.
- **Simuladores** (compra, pagar conta, quitação, consolidação) são chamadas à API. O front mostra o resultado e o texto do motivo que o back-end devolve.
- **Tempo de resposta:** metas do UX (lançar em 8 segundos) dependem de a API responder rápido. Meta do back-end: **p95 abaixo de 500 ms** para criar lançamento e abaixo de 1 s para o resumo, a medir.

## 10. Linguagem do back-end e limites da Vercel

**Decisão:** Node com TypeScript, Hono e `@hono/zod-openapi`. O contrato OpenAPI sai dos esquemas Zod e os tipos do front são gerados a partir dele. Python com FastAPI e .NET foram avaliados e rejeitados (ver `decisoes.md`): a vantagem do FastAPI era o contrato sair pronto dos modelos, e o `zod-openapi` entrega o mesmo. Node ainda mantém uma só linguagem no repositório.

A Vercel executa funções Node (Fluid compute). Limites relevantes (conferir na documentação no momento de implantar, em [limites das funções](https://vercel.com/docs/functions/limitations)):
- **Duração:** até 300 segundos no plano gratuito (Hobby). Nenhuma chamada do app chega perto disso.
- **Plano gratuito (Hobby):** é para uso **pessoal e não comercial**, com limites mensais que, se estourados, bloqueiam o recurso por cerca de 30 dias. Para uso do dono e da família serve. Se o app virar produto aberto a outras pessoas, passa a exigir plano pago. Fonte: [política de uso justo](https://vercel.com/docs/limits/fair-use-guidelines).

## 11. Custo e limites (meta: zero)

Meta do usuário: o que for opcional só entra se for **gratuito** e **sem depender de serviço externo novo**.

| Peça | Plano | Observação |
|---|---|---|
| Front-end e API | Vercel Hobby (gratuito) | Uso pessoal e não comercial. Duas funções no mesmo repositório, dois projetos |
| Banco e login | Firebase (projeto próprio da v2) | A cota gratuita de leituras e escritas por dia do Firestore tem limite. **Conferir no console se o projeto está no plano gratuito ou pago**, e os valores atuais da cota |
| E-mail de verificação e de redefinição de senha | **Firebase Auth** (embutido) | Gratuito e já no stack. Não usa provedor de e-mail externo |
| Limite de requisições | Contador no Firestore | Sem Redis nem serviço novo |
| Atualização da tela | Consulta periódica à API | Sem WebSocket nem serviço de mensagens |
| Monitoramento | Logs da Vercel | Sem ferramenta externa |

Cuidados para ficar dentro da cota gratuita (estimativas a confirmar com medição real):
- **Uma leitura por chamada para checar o papel do usuário.** Para não repetir leitura a cada requisição, o back-end guarda o papel em memória por poucos segundos dentro da mesma instância.
- **Consulta periódica leve:** a checagem de versão lê só 1 documento. A 20 a 30 segundos e só com a tela aberta, o consumo mensal por pessoa fica baixo.
- **Resumo do Início:** uma tela lê os lançamentos do mês e os cartões. Para famílias pequenas fica em centenas de leituras por abertura. Vale medir antes de liberar o uso diário.
- **Evitar consultas sem limite:** toda listagem por mês ou por cursor, nunca "tudo".
- Alerta no próprio app (para o dono) quando o consumo diário passar de um percentual da cota, se a medição for possível. Se não for, o acompanhamento é pelo console do Firebase.
