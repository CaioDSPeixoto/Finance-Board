# Modelo de dados no Firestore

> Algumas tabelas abaixo descrevem o modelo proposto. Para movimentações, conferência de faturas, histórico e restrições de restauração, veja a [estabilização](estabilizacao.md). Para campos vigentes, consulte os [tipos da API](../apps/api/src/dominio/tipos.ts).

Decisão: o banco é o **Firebase (Firestore e Authentication) de um projeto próprio da v2**, acessado só pelo back-end. Os dados da v1 não são migrados. Este documento traduz o escopo (`produto.md`) e a experiência (`experiencia-de-uso.md`) para esse banco.
As coleções de família, contas, categorias, lançamentos, pagamentos e histórico já existem no código (v2.0). O restante é desenho para as fases seguintes.

> **Atualização de arquitetura:** o back-end é separado e o front-end **nunca** acessa o Firestore nem o Firebase Auth. Onde este documento fala em o cliente ler, assinar tempo real ou aplicar regras de leitura, vale `arquitetura.md`: as coleções ficam fechadas ao cliente e toda leitura passa pela API.

## 1. Consequências de ficar no Firestore

O Firestore não tem junção nem soma ilimitada sem custo, e cobra por leitura. Isso pede quatro regras:

1. **Tudo de uma família fica sob um único documento raiz** (`familias/{familiaId}/...`). Uma regra de segurança só, consultas sempre com escopo, e o custo cresce com o tamanho da família (pequeno).
2. **Dinheiro em centavos inteiros**, nunca decimal.
3. **Pouco dado derivado e guardado**, e só quando a leitura ficaria cara. Os poucos campos guardados (por exemplo, `pagoCentavos`) são atualizados **somente dentro de transação**, e há conferência periódica.
4. **Todo acesso ao banco é do back-end** (Admin SDK). O cliente não lê nem grava direto, e não há assinatura em tempo real no front. Isso mantém regras de negócio, papéis e áreas visíveis no servidor.

Somas que seriam caras de refazer a cada leitura ficam **guardadas e atualizadas na mesma transação** que muda o dado. Exemplo já implementado: o saldo da conta usa `efeitosAcumuladosCentavos`, incrementado ao pagar e ao estornar. A consulta de agregação `sum` do Firestore foi descartada para o saldo porque exige índice composto. Para a fatura (v2.1), decidir entre campo acumulado e agregação quando chegar a hora.

## 2. Estrutura

```
familias/{familiaId}
  membros/{uid}                papel, áreas visíveis
  contas/{contaId}
  categorias/{categoriaId}
  cartoes/{cartaoId}
  faturas/{cartaoId}_{AAAA-MM}
  lancamentos/{lancamentoId}
  pagamentos/{pagamentoId}
  transferencias/{transferenciaId}
  recorrencias/{recorrenciaId}
  dividas/{dividaId}
  pagamentosDivida/{id}
  aplicacoes/{aplicacaoId}
  movimentosAplicacao/{id}
  avaliacoesAplicacao/{id}
  metas/{metaId}
  orcamentos/{AAAA-MM}_{categoriaId}
  lembretes/{lembreteId}
  atalhos/{atalhoId}
  historico/{id}
convites/{conviteId}           (raiz: o destinatário ainda não é membro)
usuarios/{uid}                 preferências, familia padrão, fuso
```

Os campos de data de vencimento são **texto `AAAA-MM-DD`** (ordenam e filtram por faixa). Instantes (criação, exclusão) são `Timestamp`. Todo documento tem `criadoEm`, `criadoPor`, `atualizadoEm`, `atualizadoPor` e `excluidoEm` (**sempre presente, `null` quando ativo**, porque o Firestore só filtra campo existente).

## 3. Coleções e campos

### 3.1 Família e membros
| Coleção | Campos |
|---|---|
| `familias` | `nome`, `donoId`, `codigoConvite`, `moeda` ("BRL"), `fuso` |
| `membros/{uid}` | `papel` (`dono`, `editor`, `leitor`), `areasVisiveis` (lista de: `lancamentos`, `cartoes`, `dividas`, `investimentos`, `saude`), `nomeExibicao`, `entrouEm` |

- **Papéis:** `dono` (tudo e gerencia membros), `editor` (lança, edita, paga, mas não apaga a família nem muda papéis), `leitor` (só vê).
- **Áreas visíveis:** como o usuário pode querer compartilhar só parte das informações, cada membro tem a lista de áreas que enxerga. Padrão do leitor: `lancamentos`, `cartoes`. Dívidas, investimentos e saúde ficam **ocultas por padrão** e o dono liga se quiser.
- Há sempre pelo menos um `dono`. O dono não pode ser removido. Transferir a propriedade é uma ação à parte.

### 3.2 Contas e categorias
| Coleção | Campos |
|---|---|
| `contas` | `nome`, `tipo` (corrente, poupanca, carteira, investimento), `saldoInicialCentavos`, `dataSaldoInicial`, `ativa` |
| `categorias` | `nome`, `tipo` (despesa, entrada), `essencial` (bool), `cor`, `icone`, `sistema` (bool, protegida) |

- **Conta Padrão:** toda família tem a conta de id `padrao` (nome "Padrão", tipo carteira, saldo inicial zero), criada junto com a família. Na API, o campo `padrao` da conta é derivado desse id. Pagamento ou recebimento de lançamento sem conta escolhida grava o efeito nela. Família antiga sem esse documento ganha a conta no primeiro pagamento sem conta, e a listagem de contas a mostra com saldo zero enquanto ela não existir. O saldo do Início soma todas as contas, inclusive a Padrão.
- Pagamentos gravados sem conta **antes** da conta Padrão existir não têm efeito em nenhum saldo, e o estorno deles também não. Levá-los para a Padrão exige um ajuste pontual de dados.

### 3.3 Cartões e faturas

**Estado:** implementado (v2.1). Limite extra, taxas e alertas ficam para depois.

| Coleção | Campos |
|---|---|
| `cartoes` | `nome`, `titular` (texto livre: "meu", "da Ana", "da família"), `emissor` (nubank, inter, santander, itau, caixa, mercadoPago, nomad, havan, outro), `bandeira` (mastercard, visa, elo, americanExpress, hipercard, semBandeira), `limiteCentavos`, `diaDeFechamento`, `diaDeVencimento`, `contaId` (conta de pagamento padrão, `null` usa a Padrão), `ativo` |
| `faturas/{cartaoId}_{AAAA-MM}` | `cartaoId`, `mes` (mês do fechamento), `fechamento`, `vencimento`, `totalCentavos`, `pagoCentavos`, `roladoCentavos` |

- **Id determinístico da fatura** (`{cartaoId}_{AAAA-MM}`): a primeira compra do mês cria a fatura com `set` e `merge`, sem consulta prévia.
- **Totais guardados:** `totalCentavos` (compras e juros somam, crédito subtrai), `pagoCentavos` e `roladoCentavos` mudam só dentro da transação que grava a compra, o pagamento ou o estorno. **Aberto** = total menos pago menos rolado.
- **Situação** é derivada na leitura: `aberta` até o fechamento, `fechada` até o vencimento, `vencida` depois, `paga` quando não há valor em aberto, `parcial` quando foi paga em parte e o restante foi para a fatura seguinte.
- **Compra no cartão** é um lançamento com `cartaoId`, `faturaId`, `compraId`, `parcelaNumero` e `parcelaTotal` (estes dois `null` à vista), `origem = compraNoCartao`, `competencia` = data da compra e `vencimento` = vencimento da fatura. Até 24 parcelas; os centavos que sobram vão para as primeiras. Esses lançamentos não aparecem nas listas de contas a pagar nem no resumo, e as rotas de pagar, adiar, editar e excluir lançamento os recusam (`item_do_cartao`).
- **Fatura a pagar** (resumo do Início e lista de cartões) é a fatura já fechada com valor em aberto. A fatura ainda aberta para compras pode ser paga antes; compra nova nela depois disso volta a deixar valor em aberto.
- **Uso do limite** = soma do aberto de todas as faturas do cartão, o que já inclui as parcelas futuras. Disponível = limite menos usado, e pode ficar negativo.
- **Pagar a fatura** grava em `pagamentos` um registro com `faturaId` (e `lancamentoId` nulo) que desconta da conta. Dois modos:
  - `total`: quita a fatura. Se o valor pago for maior que o aberto, a diferença vira um item de juros (`origem = jurosDaFatura`, categoria Juros e taxas). Se for menor, vira um item de crédito (`origem = creditoNaFatura`) e a tela avisa para conferir se falta estornar alguma compra.
  - `parcial`: o valor precisa ser menor que o aberto. O restante vai para a fatura do mês seguinte como item `restanteDaFatura` e soma em `roladoCentavos` desta. Os juros do banco aparecem quando a fatura seguinte for paga informando o valor real.
- **Estorno do pagamento da fatura** devolve o valor à conta, apaga (de forma lógica) o item de juros, crédito ou restante que o pagamento criou e desfaz os totais. É recusado se o restante já estiver numa fatura seguinte com pagamento.
- **Excluir compra** (só o dono) apaga todas as parcelas e tira os valores das faturas. É recusado se alguma dessas faturas tiver pagamento.

### 3.4 Lançamentos e pagamentos
`lancamentos`:

| Campo | Descrição |
|---|---|
| `tipo` | `despesa` ou `entrada` |
| `titulo` | opcional, usa a categoria se vazio |
| `valorCentavos` | inteiro > 0 |
| `vencimento` | `AAAA-MM-DD` (quando o dinheiro sai ou entra) |
| `competencia` | `AAAA-MM-DD` (quando o gasto aconteceu; igual ao vencimento fora do cartão) |
| `categoriaId` | pode ser a categoria de sistema "Sem categoria" |
| `contaId` | conta de origem ou destino (opcional) |
| `cartaoId`, `faturaId` | quando é compra no cartão |
| `compraId`, `parcelaNumero`, `parcelaTotal` | agrupam parcelas de uma compra |
| `origem` | `normal`, `pagamentoDeConta`, `recorrencia`, `juros` |
| `contaOrigemId` | quando `origem = pagamentoDeConta`: id da conta que foi paga no cartão |
| `recorrenciaId` | quando veio de recorrência |
| `valorEstimado` | bool (conta variável, por exemplo luz) |
| `pagoCentavos` | **guardado**, soma dos pagamentos. Só muda em transação |
| `quitado` | **guardado**, `pagoCentavos >= valorCentavos` |
| `observacao`, `tags` | opcionais |

`pagamentos`:
`lancamentoId`, `valorCentavos`, `data`, `contaId` (opcional), `tipo` (`pagamento` ou `estorno`), `criadoPor`.

Regras:
- **Aberto** = `valorCentavos - pagoCentavos` (derivado na leitura).
- **Estorno** é um pagamento do tipo `estorno` que **subtrai**. O histórico dos pagamentos nunca é apagado.
- **Adiar** altera `vencimento` no **mesmo** lançamento e grava o histórico. O status "movido" da v1 deixa de existir.
- **Excluir** grava `excluidoEm` (exclusão lógica). Não se exclui lançamento com pagamento sem antes estornar.

### 3.5 Transferências
`origemContaId`, `destinoContaId` (ou `cartaoId` para pagamento de fatura, ou `aplicacaoId` para aporte), `valorCentavos`, `data`, `tipo` (`entreContas`, `pagamentoDeFatura`, `aporte`, `resgate`).
Pagamento de fatura: uma transferência que, **na mesma transação**, grava `pagamentos` para cada lançamento da fatura e atualiza `faturas.status`. Se o valor pago for menor que o total, cria uma `dividas` do tipo `cartao` com o restante.

### 3.6 Contas fixas (`fixos`)
`tipo`, `titulo`, `valorCentavos`, `valorEstimado`, `categoriaId`, `contaId`, `diaDoVencimento` (1 a 31), `primeiroMes` e `ultimoMes` (`AAAA-MM`, o último opcional), `pausado`, `geradoAte` (último mês já gerado), `excluidoEm`.
- **Geração idempotente:** o lançamento gerado tem id `fixo_{fixoId}_{AAAA-MM}` e os campos `origem = fixo`, `fixoId`, `mesDoFixo` e `retiradoPeloFixo`. Gerar duas vezes não duplica. Só volta a valer o lançamento que o próprio fixo retirou (pausa, encerramento ou exclusão do fixo) e que não foi pago. O que o dono excluiu à mão não volta.
- **Janela:** ao criar ou retomar, gera do mês atual até 11 meses à frente, respeitando início e fim. Ao montar o resumo do Início, a API completa a janela de cada fixo ativo cujo `geradoAte` ficou para trás. Não há agendador externo.
- **Editar, pausar e encerrar** só mexem em lançamentos do fixo com `pagoCentavos = 0`, não excluídos e com `mesDoFixo` dentro do período afetado. Lançamentos pagos e passados não mudam. Editar só aplica os campos que mudaram, e mudar o dia não mexe em mês adiado.
- **Retomar** também reabre um fixo encerrado (limpa `ultimoMes`). **Excluir** o fixo é só do dono e retira as contas dele ainda não pagas. Pausar, encerrar e excluir gravam no histórico os ids retirados.
- **Completar a janela** roda uma transação por fixo, isola o erro de cada um no log e sobe a `versao` da família uma vez só, quando algo foi gerado.
- O nome no código é `fixo` porque "conta" já é a conta do banco.

### 3.7 Dívidas
`dividas`: `credor`, `tipo` (cartao, financiamento, emprestimo, consignado, fatura, pessoa, outro), `valorOriginalCentavos`, `saldoCentavos`, `taxaMensal`, `parcelaCentavos`, `parcelasRestantes`, `proximoVencimento`, `negativada`, `garantia`, `sistemaAmortizacao` (opcional), `indexador` (opcional), `parteSeguroTarifaCentavos` (opcional), `cartaoId` (se vier de fatura), `renegociadaDeId`, `status` (`ativa`, `renegociada`, `quitada` gravados; "vencida" derivada).
`pagamentosDivida`: `dividaId`, `valorCentavos`, `data`, `contaId`.

### 3.8 Investimentos, metas, orçamentos e lembretes
- `aplicacoes`: `nome`, `classe`, `instituicao`, `contaId`, `liquidezImediata` (bool).
- `movimentosAplicacao`: `aplicacaoId`, `tipo` (aporte, resgate, rendimento), `valorCentavos`, `data`.
- `avaliacoesAplicacao`: `aplicacaoId`, `data`, `valorCentavos`.
- `metas` (**implementado**): `nome`, `valorAlvoCentavos`, `primeiroMes`, `prazoMes` (`AAAA-MM`), `contaId` (conta de tipo `reserva` criada com a meta; o "já guardado" vira o saldo inicial dela), `contaOrigemId` (de onde o dinheiro sai, `null` usa a Padrão), `situacao` (ativa, concluida, encerrada).
  - Todo mês a meta tem um lançamento de despesa de id `meta_{metaId}_{AAAA-MM}`, com `origem = meta`, `metaId`, `contaDestinoId` (a conta da meta), categoria de sistema `metas-e-reservas` (criada quando a primeira meta nasce) e vencimento no último dia do mês. Pagar esse lançamento, total ou em parte, tira o valor da conta de origem e põe na conta da meta, então o saldo total não muda. O estorno desfaz os dois lados. Pagar com a própria conta da meta é recusado (`conta_da_meta`).
  - **Plano do mês:** base = o que falta (alvo menos o guardado antes do mês) dividido pelos meses até o prazo. A folga do mês (entradas menos saídas previstas, com contas fixas e faturas, sem as metas) é comparada com a média da folga dos até 3 meses anteriores que têm lançamentos; a razão, limitada entre 0,5 e 1,5, multiplica a base. Sem 3 meses de histórico ou com média sem folga, vale a base. No último mês do prazo, a sugestão é tudo o que falta.
  - Ao abrir o Início ou as Metas (quem pode editar), a API fecha os meses passados (o lançamento fica com o valor que foi guardado, ou é excluído se nada foi guardado; o que faltou entra no cálculo dos meses seguintes) e cria ou ajusta o lançamento do mês atual. Se o valor do mês já tiver pagamento, ele não fica abaixo do que foi guardado. Um mês excluído à mão não é recriado. Ao chegar no alvo, a meta fica concluída; depois do prazo, para de sugerir até o prazo ser estendido.
  - Os lançamentos de meta não entram em entradas, saídas, vencidos, a pagar nem nas notificações. O resumo do mês os mostra à parte (`paraGuardarCentavos`, `guardadoCentavos`).
- `orcamentos`: `mes`, `categoriaId`, `limiteCentavos`.
- `lembretes`: ver seção 4.12 do escopo. `modeloId`, `tipo` (obrigacao ou beneficio), `vencimento`, `valorEstimadoCentavos`, `certeza` (estimado, provavel, confirmado), `cotaUnica`, `diasAntecedencia`.
- `fgts` (documento único em `lembretes` ou em `familias/{id}/fgts/atual`): `saldoCentavos`, `dataConferencia`, `saqueAniversario` (bool), `mesAniversario`, `ultimoUsoFinanciamento`, `salarioBrutoCentavos` (**dado sensível**, visível só ao dono e a quem tiver a área `saude`).
- `atalhos`: lançamentos favoritos (`titulo`, `valorCentavos`, `categoriaId`, `cartaoId`, `ordem`).
- `historico`: `entidade`, `entidadeId`, `acao`, `antes`, `depois`, `por`, `em`. Gravado **na mesma transação** da alteração.

### 3.8.1 Notificações e sugestões (calculadas, sem coleção)

- `GET /notificacoes`: contas de despesa em aberto atrasadas ou vencendo em até 3 dias, faturas fechadas atrasadas ou vencendo em até 3 dias e cartões com 80% ou mais do limite usado. Cada aviso tem um `id` que fica igual enquanto o aviso for o mesmo; o front guarda no aparelho quais já foram vistos.
- `GET /categorias` traz `usosRecentes` (lançamentos feitos à mão, sem parcelas repetidas, com competência nos últimos 90 dias) e `GET /sugestoes-de-descricao` traz as 30 descrições mais usadas no mesmo período, com a categoria mais usada em cada uma. A contagem é da família inteira.

### 3.9 Convites
Raiz `convites/{codigo}` (o código, sem hífen, é o id do documento): `familiaId`, `papel` (`editor` ou `leitor`), `criadoPor`, `criadoEm`, `expiraEm` (24 horas), `usadoEm`, `usadoPor`, `canceladoEm`.
- O código tem 12 letras e números sem os que confundem (0, O, 1, I, L) e é mostrado como `XXXX-XXXX-XXXX`. O link é `<endereço do app>/convite/<código>`. A API aceita o código com ou sem hífen e em minúsculas.
- Vale enquanto não foi usado, não foi cancelado e não expirou. Usar o convite cria o membro com o papel do convite, marca `usadoEm` e `usadoPor` na mesma transação, e o código deixa de valer.
- A consulta do convite (`GET /api/convites/{codigo}`) não exige login, para a tela mostrar o nome da família antes do cadastro. O cadastro (`POST /api/auth/cadastrar`) só aceita um código válido. As duas rotas públicas têm limite de 20 tentativas por hora por origem, contado em `limitesDeTentativas` (a origem é guardada só como HMAC com o segredo `SEGREDO_DO_LIMITE_DE_TENTATIVAS`, e IPv6 conta pelo prefixo /64). Cada contador tem `expiraEm`, para a política de TTL do Firestore apagar os vencidos. Essa política exige o plano Blaze e ainda não está criada, então hoje os contadores vencidos ficam no banco sem uso. Sem cabeçalho de origem, o pedido não é limitado e o log registra o aviso.
- Se o servidor cair entre criar a conta e usar o convite, a conta fica sem família e o convite continua valendo: a pessoa entra com "Já tenho conta" e usa o mesmo link.
- Família excluída: `familias.excluidoEm` preenchido, cada documento de `membros` ganha `familiaExcluida: true` (o papel fica guardado e o acesso é barrado em `exigirPapel`), a família sai de `usuarios.familiaIds` de cada membro, os convites ativos são cancelados e o histórico registra a exclusão com os membros. Os dados financeiros continuam no banco.

## 4. Segurança

### 4.0 Criptografia dos dados

- Cada família tem uma chave própria (AES-256-GCM). Dentro de `familias/{id}` e das subcoleções, os campos `nome`, `titulo`, `titular`, `observacao`, `antes`, `depois`, `resultado` e todo campo terminado em `Centavos` são gravados cifrados (texto que começa com `cfr2.`), amarrados ao caminho do documento e ao nome do campo. Ficam abertos, porque as consultas filtram por eles ou não identificam a pessoa: ids, datas e competências, `tipo`, `quitado`, situações, parcelas, emissor e bandeira do cartão, dias de fechamento e vencimento, e no histórico `entidade`, `entidadeId`, `acao`, `por` e `em`. O tamanho do texto cifrado revela o tamanho do valor.
- A cifra é feita por `apps/api/src/cifra/cifraNoFirestore.ts`, com funções explícitas de gravação e leitura de documentos financeiros. Campo cifrado não aceita `FieldValue.increment`; somas usam `servicos/somasNaTransacao.ts`, que lê e grava dentro da transação.
- Cada pessoa tem um par de chaves RSA em `usuarios/{uid}.chaves`. A parte privada fica trancada duas vezes com scrypt: pela senha e pelo nome da mãe ou do pai (`responsavelDaRecuperacao`), normalizado sem acento, sem maiúscula e sem espaço extra, com pelo menos nome e sobrenome. A API exige também um link de uso único recebido por e-mail para concluir a recuperação. A trava da recuperação também usa `SEGREDO_DA_RECUPERACAO`, então só o banco não basta para testar nomes.
- Trocar a senha grava antes a chave trancada pela senha nova em `chaves.pelaSenhaNova`, troca a senha no Firebase e só então promove para `chaves.pelaSenha`. O login tenta as duas, para uma falha no meio não separar a senha das chaves. Configurar a recuperação pede a senha atual.
- `familias/{id}/membros/{uid}.chaveDaFamilia` guarda a chave da família trancada pela chave pública do membro. Quem entra por convite fica com `null` até algum membro com acesso abrir o app (a lista de famílias libera os pendentes).
- No login, a chave privada é aberta com a senha e vai para o cookie `chaves`, cifrado com `SEGREDO_DAS_CHAVES_DA_SESSAO`. Cada requisição abre só as chaves das famílias que usa.
- A consulta pública de convite não mostra o nome da família, porque ele está cifrado.

### 4.1 Acesso ao Firestore

O projeto Firestore é criado em **modo produção** e o arquivo `firestore.rules`, na raiz do repositório, **nega todo acesso de cliente** a qualquer caminho. Só a conta de serviço do back-end (Admin SDK) lê e grava, porque ela ignora as regras. A negação total é deliberada: nenhuma coleção da v2 tem regra para usuário final, então ninguém abre uma coleção por engano ao criar outra.
- **Cliente sem acesso:** as coleções da v2 não têm regra de leitura nem de escrita para usuário final. Só o back-end, com a conta de serviço, acessa. Todo o controle de papel acontece nele.
- **Áreas visíveis** (dívidas, investimentos, saúde, FGTS) são filtradas pelo back-end em cada resposta. O dado oculto não sai do servidor.
- A lista da tela atualiza por consulta periódica a um contador de versão (ver `arquitetura.md`, seção 6).

### 4.2 Validação no servidor
- Papel checado em toda operação de escrita: `leitor` nunca escreve, `editor` não gerencia membros nem exclui a família.
- Entrada validada: valor inteiro positivo em centavos, data no formato, ids pertencem à mesma família.
- **Limite de requisições** por usuário e ação, **em armazenamento compartilhado** (não em memória), corrigindo D13.
- Log estruturado de ações de escrita. Dados sensíveis (salário, saldo) nunca vão para o log.

## 5. Operações que precisam de transação

Todas no servidor, uma transação (ou lote) por operação:
| Operação | O que muda na mesma transação |
|---|---|
| Pagar lançamento | cria `pagamentos`, atualiza `pagoCentavos` e `quitado` do lançamento, grava `historico` |
| Estornar pagamento | cria `pagamentos` do tipo `estorno`, atualiza `pagoCentavos` e `quitado`, `historico` |
| Criar compra parcelada | cria N `lancamentos` (cada um com seu `faturaId`) e as `faturas` que ainda não existem |
| Pagar fatura | cria `transferencias`, N `pagamentos`, atualiza N lançamentos, atualiza `faturas.status`, cria `dividas` se parcial |
| Pagar conta no cartão | baixa a conta (pagamento), cria o lançamento de compra no cartão (parcelas), cria o lançamento de `juros` |
| Adiar | atualiza `vencimento`, `historico` |
| Renegociar dívida | cria a nova `dividas`, marca a antiga como `renegociada` |
| Convite aceito | cria `membros`, atualiza `convites` |

Conferência periódica: um comando de **reconciliação** compara `pagoCentavos` com a soma real de `pagamentos` e lista divergências. Roda sob demanda, não corrige sozinho.

Lotes de **até 450 operações** por segurança (o limite do Firestore é 500). Parcelamento máximo de 60 parcelas cabe.

## 6. Índices e consultas principais

| Consulta | Índice |
|---|---|
| Lançamentos do mês | `excluidoEm == null`, `vencimento` entre início e fim |
| Lançamentos de uma fatura | `faturaId ==`, `excluidoEm == null` |
| Em aberto por cartão | `cartaoId ==`, `quitado ==`, `vencimento` |
| Em aberto geral (próximos vencimentos) | `quitado == false`, `excluidoEm == null`, `vencimento` |
| Por categoria no mês | `categoriaId ==`, `vencimento` entre |
| Sem categoria | `categoriaId ==` (id da categoria de sistema), `excluidoEm == null` |
| Parcelas de uma compra | `compraId ==`, `parcelaNumero` |
| Pagamentos de um lançamento | `lancamentoId ==`, `data` |

Os índices compostos entram no arquivo de índices do Firebase, versionado no repositório do projeto novo.

## 7. Cálculos

- Todos os cálculos de dinheiro ficam em **um único módulo de funções puras** (sem acesso ao banco), **dentro do back-end**. O front só mostra os resultados (inclusive simuladores). Não há testes automatizados por decisão atual, então a validação é manual e pelo teste de ponta a ponta local.
- As regras da v1 que mudaram (parcial carregado, `moved`) não são reaproveitadas. Os cálculos da v2 são escritos do zero, a partir de `produto.md`, seção 6.

## 8. Back-end e front-end separados

Decisão: Node com TypeScript, Hono e Admin SDK, em projeto separado (ver `arquitetura.md`, seção 10, e `decisoes.md`). Front-end: aplicação web instalável (PWA) que só conversa com a API por HTTP, sem chaves e sem SDK do Firebase. O login é feito pelo back-end (ver `arquitetura.md`, seção 3), e o servidor valida o cookie de sessão em cada chamada. Hospedagem: Vercel, com o front-end e a API em projetos separados.

### 8.1 API (v2.0 e v2.1), por recurso
**Estado:** estão implementados hoje os recursos de família, contas, categorias, resumo, versão, lançamentos, pagamentos, estorno, adiamento, contas fixas, convites, cartões, compras no cartão e faturas (ver, pagar, estornar e listar as do mês), mais a autenticação (`entrar`, `sair`, `sair-em-todos`, `eu`). O restante da tabela é desenho para as fases seguintes.

Prefixo `/api/familias/{familiaId}`. Todas exigem usuário autenticado e membro da família. Escrita exige `editor` ou `dono`.

| Recurso | Operações |
|---|---|
| Família | criar, ver, renomear (dono, implementado), excluir (dono, com confirmação pelo nome) |
| Membros e convites | convidar por e-mail ou código, aceitar, recusar, mudar papel e áreas visíveis (dono), remover (dono) |
| Contas | listar, criar, editar, arquivar, ver saldo |
| Categorias | listar, criar, editar, arquivar, mesclar |
| Lançamentos | listar por mês ou período, criar, criar parcelado, editar, **pagar**, **estornar**, **adiar**, excluir, ver parcelas da compra |
| Pagar conta no cartão | informar cartão, total cobrado, parcelas. Retorna o custo e a taxa efetiva |
| Recorrências | listar, criar, editar a partir de uma data, pausar, encerrar |
| Cartões | listar, criar, editar, arquivar. Retorna uso do limite em três faixas |
| Faturas | listar por cartão, ver itens, **pagar fatura** (total ou parcial) |
| Resumo (Início) | um único retorno com saúde, hoje, próximos vencimentos, cartões, previsão curta e atenção. Implementado hoje: saldo, vencidos, a pagar e a receber em 7 dias, próximos vencimentos, faturas a pagar e o grupo `mes` (entradas, recebido, saídas, pago, resultado e saldo previsto no fim do mês) |
| Histórico | listar por entidade |
| Reconciliação | rodar a conferência de `pagoCentavos` (dono) |

**Convenções:** valores em centavos inteiros no corpo (`valorCentavos`), datas `AAAA-MM-DD`, erros com código e mensagem em pt-BR, `Idempotency-Key` em criações para o toque duplo no celular não duplicar lançamento.
Os recursos de v2.2 (simulador, plano de pagamento, saúde completa, modo reestruturação) e v2.3 (investimentos) entram depois, sobre os mesmos dados.

## 9. Hospedagem e limite de requisições

- **API** em Node com TypeScript e Hono, em **projeto separado**, implantada na Vercel (funções serverless). Usa o Admin SDK com as credenciais do projeto Firebase da v2.
- **Front-end** separado (PWA), também na Vercel, consumindo a API.
- Os cálculos ficam só na API.
- **Limite de requisições (planejado):** em funções serverless a memória não é compartilhada, então precisa de armazenamento compartilhado. Opções: um contador no Firestore (sem serviço novo, com custo de escrita) ou um Redis gerenciado (serviço novo, mais barato por chamada). Recomendo contador no Firestore na v2.0 e trocar se virar gargalo.
