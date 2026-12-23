# Especificação da v1 (o que o sistema antigo fazia)

A v1 era o módulo Financeiro de outro projeto do autor (Next.js com Firebase, tudo no mesmo app). Este documento registra o comportamento dela para que a v2 não dependa de abrir o código antigo. Nada aqui é para replicar sem pensar: cada ponto marcado com **[DEFEITO Dn]** é um comportamento errado da v1, e o `n` aponta para a tabela de `../requisitos-herdados-da-v1.md`. O que a v2 faz no lugar está em `../paridade-com-a-v1.md`.

## 1. Vocabulário

- **Board (quadro):** unidade de compartilhamento. Lançamentos, dívidas, orçamentos, metas e atalhos pertencem a um board, que tem um dono e membros. Na v2 o equivalente é a **família**.
- **Lançamento:** receita ou despesa com data de vencimento. Entidade central.
- **Mês de referência:** `AAAA-MM`. A tela mostra um mês por vez, e a data do lançamento define em que mês ele aparece.
- **Realizado:** valor já pago ou recebido. **Previsto:** valor ainda aberto.
- A v1 tinha três idiomas (pt, en, es), só nos textos de tela.

## 2. Telas da v1

| Tela | Função |
|---|---|
| Login e cadastro | E-mail e senha |
| Lista de boards | Boards do usuário, convites recebidos, entrar por código |
| Board aberto, por abas | Lista, Planejamento, Dívidas, Métricas, Cartões, Metas |
| Categorias | Criar, renomear, excluir |
| Categoria do mês | Lançamentos de uma categoria no mês |
| Receitas e despesas | Listas só de um tipo (páginas secundárias) |

O board aceitava intervalo de meses e filtros pré-aplicados por URL (vencimento e status), usados pelos links do sino de notificações.

## 3. Sessão

Login no navegador pelo Firebase Auth, e o servidor trocava o token por um cookie de sessão httpOnly de 24 horas. Convites por e-mail comparavam o e-mail do convite com o do usuário logado. Na v2 a sessão é 14 dias e o login passa pelo back-end (ver `../arquitetura.md`).

## 4. Dados da v1

| Entidade | O que guardava |
|---|---|
| Board | nome (até 120), dono, membros, código de convite (12 caracteres), data de criação |
| Lançamento | título (200), valor, vencimento, tipo, status (`paid`, `pending`, `partial`, `moved`), categoria como **texto**, valor pago, valor em aberto, valor original, vínculo com conta fixa, grupo de parcelas (índice e total), origem e destino quando carregado de outro mês, cartão (id, nome, modo, últimos dígitos), notas (500), até 10 tags, autor |
| Cartão | nome, crédito ou débito, últimos dígitos, limite, dia de fechamento, dia de vencimento. **Pessoal** do usuário, não do board |
| Dívida | nome, tipo, valor original, saldo atual, início, vencimento, status, categoria, juros, multa, parcelas, observações |
| Pagamento de dívida | dívida, valor, data, observação |
| Categoria | nome, board |
| Conta fixa (modelo) | título, valor, dia do mês, tipo, categoria, ativa |
| Convite | board, tipo (e-mail ou código), e-mail, status (pendente, aceito, recusado, cancelado) |
| Orçamento | board, mês, categoria, limite |
| Meta | título, valor alvo, valor atual, prazo, ícone |
| Atalho (template) | título, valor, tipo, categoria, cartão, tags |

Tipos de dívida: cartão, fatura, conta da casa, empréstimo, pessoa, financiamento, outro. Status de dívida: ativa, vencida, paga, renegociada.

Categorias fixas do sistema, que ninguém podia recriar: Alimentação, Transporte, Cartão Fixo, Contas Fixas.

**Defeitos de modelo:** valores em ponto flutuante **[D27]**; categoria como texto sem id **[D18]**; o mesmo campo `date` misturando compra, vencimento e competência **[D28]**; juros, cartão e vínculo de pagamento da dívida previstos mas nunca gravados **[D12]**.

## 5. Permissões

- **Membro do board:** lê tudo, cria, edita e exclui lançamentos, cria e paga dívidas, cria categorias, orçamentos, metas e atalhos.
- **Só o dono:** renomear e excluir o board, remover membro, convidar por e-mail, aprovar pedido de entrada por código.
- **Cartão:** só quem criou edita ou exclui.
- Limite de requisições por usuário e ação, em memória do servidor **[D13]**.

Na v2 os papéis são dono, editor e leitor (ver `../produto.md`).

## 6. Regras de cálculo (o núcleo)

```
valorPago(item):
  paid    -> valor pago, ou o valor total se não houver
  partial -> valor pago, ou 0
  outros  -> 0

valorAberto(item):
  paid ou moved -> 0
  senão -> max(valor em aberto gravado, ou valor - pago, 0)

valorPrevisto(item):
  pending -> valor total
  partial -> valorAberto
  outros  -> 0
```

- Itens sintéticos e itens `moved` ficam fora de todos os totais.
- **Saldo do mês** = receitas realizadas menos despesas realizadas.
- **Saldo acumulado** = saldo realizado de tudo antes do primeiro dia do mês, mais o saldo do mês. Ficava escondido atrás de um botão, e a tela destacava o saldo do mês.
- **Vencido** = vencimento antes de hoje e status diferente de `paid` e `moved`.
- Arredondamento em duas casas.
- **[DEFEITO D2]** "hoje" era calculado em UTC. No Brasil, depois das 21h o sistema achava que já era o dia seguinte.

A v2 não guarda "valor em aberto". Ele é sempre derivado de valor menos pagamentos (D3).

## 7. Funcionalidades do board

### 7.1 Lista do mês
- Seletor de mês e de board. Trocar de mês limpa os filtros.
- Cartões de resumo: receitas, despesas, saldo do mês, vencido, saldo acumulado.
- Modo privacidade (esconde valores, só no navegador) e exportação CSV.
- Atualização em tempo real por assinatura do banco.
- Filtros no navegador: texto (sem acento), status, tipo, tag e janela de vencimento (vencidos, hoje, amanhã, 7 dias, 30 dias, em aberto, quitados).
- Ordenação: data (crescente e decrescente), valor em aberto (crescente e decrescente), status.
- Sugestão de títulos já usados no mês.

### 7.2 Criar lançamento
Campos: tipo, categoria (obrigatória), título (obrigatório), valor, data, notas, tags, "já pago", parcelas (1 a 60), conta fixa e cartão.

- **[DEFEITO D6]** o valor era lido por `parseFloat`: aceitava zero e negativo, e só ponto decimal.
- **Parcelado:** cria N lançamentos de uma vez, um por mês, no mesmo dia. O total é dividido em **centavos**, e as primeiras parcelas recebem o centavo que sobra, sem perda. O título de cada uma é `Título (i/N)`. Todas compartilham um id de grupo. "Já pago" vale só para a primeira parcela.
- **[DEFEITO D1]** a data da parcela transbordava em dias 29 a 31 (31/01 mais um mês virava 03/03). O correto é limitar ao último dia do mês.
- **Conta fixa:** só valia na categoria "Contas Fixas", sem parcelas. Criava um modelo (título, valor, dia do mês) e o sistema gerava o lançamento de todo mês ao abrir o board, com id determinístico para não duplicar. O dia era limitado ao último do mês. A projeção de 6 meses mostrava os fixos futuros sem gravar.
- **[DEFEITO D7, D8]** a conta fixa dependia do nome traduzido da categoria (quebrava em en e es) e não havia como editar, pausar ou encerrar o modelo.
- **Cartão no lançamento:** campos opcionais de cartão. Na categoria "Cartão Fixo" o título era gerado como `Cartão <nome> final <dígitos> - Crédito|Débito`.
- **Atalhos (templates):** botões que abriam o formulário preenchido. **[DEFEITO D9]** não havia tela para criar ou excluir atalhos.
- Categoria nova direto no formulário.

### 7.3 Pagar, receber, parcial e mover
Um diálogo com três opções.

- **Total:** `paid`, pago igual ao valor, aberto zerado. Apagava os itens carregados para o mês seguinte.
- **Parcial:** soma ao já pago. Se o restante chega a zero ou menos, vira total. Senão o original vira `partial`, e **o restante vira um novo lançamento no mês seguinte** (mesmo dia, mesmo título, categoria e cartão). Regra importante: o mês original conta só o valor pago, e o restante vive só no mês seguinte, para não contar duas vezes. Depois do parcial, o item original não aceita novo pagamento.
- **Mover para o mês seguinte:** o original vira `moved` (fica fora de todos os totais e não paga mais), e nasce um item `pending` com o valor total no mês seguinte.
- **[DEFEITO D1]** mover também transbordava em dias 29 a 31.
- Não valia para sintéticos, movidos ou já pagos. Ao abrir o mês, uma rotina corrigia dados parciais antigos sem o restante gravado.

Na v2 não existe "mover" nem o restante carregado: pagamento é um registro, e **adiar** só muda o vencimento (D3, D4, D5).

### 7.4 Marcar como pago e reverter
- Alternar `paid` e `pending` sem passar pelas regras de pagamento **[DEFEITO D5]** (não limpava o restante carregado do parcial).
- Reverter pagamento só funcionava para quitação total. Parcial não revertia **[DEFEITO D19]**.

### 7.5 Editar e excluir
- Editava só itens que não estivessem pagos nem parciais. O status era recalculado pelo valor pago informado.
- **[DEFEITO D3]** o valor em aberto não era recalculado ao editar o valor.
- **[DEFEITO D4]** itens `moved` podiam ser editados e voltavam a `pending` sem tratar o item criado no mês seguinte.
- **[DEFEITO D24]** não dava para remover o cartão de um lançamento.
- Excluir era bloqueado para pagos e parciais, e apagava os itens carregados. Parcelas se excluíam uma a uma.

### 7.6 Ações em massa
Seleção de até 100 itens. Pagar, mover e excluir, com regras de elegibilidade na tela. O servidor devolvia quantos foram alterados e quantos foram pulados. **[DEFEITO D23]** a tela evitava pagar um parcial já carregado, o servidor não.

## 8. Categorias

- Lista = 4 fixas mais as do board. Criar não permitia nome repetido. Renomear atualizava todos os lançamentos com o nome antigo, mas não os orçamentos **[DEFEITO D18]**. Excluir era bloqueado se a categoria estivesse em uso.

## 9. Cartões

- Cadastro com validações (últimos dígitos, limite maior ou igual a zero, dias de 1 a 31).
- **Ciclo da fatura:** do dia seguinte ao fechamento do mês anterior até o fechamento do mês. Dias maiores que o fim do mês eram limitados.
- **Uso do cartão:** soma do valor **total** das despesas do cartão no ciclo. Débito e crédito somavam juntos. Painel com limite total, usado, disponível e percentual. Uso acima do limite era permitido.
- **[DEFEITO D22]** parcelas futuras ainda não faturadas não prendiam limite. **[DEFEITO D16]** o cartão era do usuário, e os outros membros do board viam só a cópia do nome.
- Não existia fatura como objeto, nem pagamento de fatura (o usuário lançava uma despesa à mão, com risco de contar a compra duas vezes).

## 10. Dívidas

- **Cadastro:** nome, tipo, valor original, saldo atual, início, vencimento, categoria, parcelas e observação. O status inicial era derivado (paga, vencida ou ativa).
- **Pagar ou abater:** valor, data e observação. O saldo novo é o saldo menos o valor, sem ficar negativo. Atualizava a dívida e gravava o pagamento na mesma transação.
- **Renegociar:** novo saldo, vencimento e parcelas. O status virava "renegociada". **[DEFEITO D20]** a mesma dívida era editada e o histórico se perdia.
- **Gerar parcelas futuras:** de 1 a 60 lançamentos de despesa com o saldo atual dividido em centavos. Uma dívida gerava parcelas uma vez só.
- **[DEFEITO D11]** o status só era recalculado em criação, pagamento e renegociação. A dívida não virava "vencida" sozinha.
- Painel: total em aberto, vencido, vencendo no mês, parcelado futuro, quitadas, dívida prioritária, saldo por tipo, progresso por dívida e evolução estimada do saldo em 6 meses.
- **Simulador de quitação:** valor extra por mês e estratégia (avalanche ou bola de neve), com meses até quitar, total pago e juros, comparando as duas. O pagamento mínimo era saldo dividido pelas parcelas, ou o maior entre 5% do saldo e R$ 50. Limite de 360 meses. **[DEFEITO D12]** como a taxa nunca era gravada, os juros eram sempre zero na prática. O código também não registrava o pagamento por dívida.
- Dívidas entravam no planejamento como sinal de risco, sem somar de novo como despesa.

## 11. Planejamento

Cálculo do mês a partir dos lançamentos e das dívidas:

- `saldoRealizado` = receitas pagas menos despesas pagas. `saldoPrevisto` = realizado mais receita pendente menos despesa pendente.
- `gastoDiárioRecomendado` = saldo previsto dividido pelos dias restantes (hoje inclusive).
- **Ritmo:** acima se o gasto diário real passa de 110% do recomendado, perto se chega a 80%, senão abaixo.
- **Risco:** alto se o saldo previsto é negativo, médio se há vencido ou se o recomendado diário é menor que R$ 30, senão baixo.
- Vencidos e vencendo em até 3 dias, 3 maiores despesas em aberto, 3 categorias que mais comprometem.
- **Recomendações** (até 4): saldo negativo, vencidos, ritmo acima, categoria dominante (40% ou mais), dívida prioritária, reserva diária para dívidas, saudável.
- **Projeção de 6 meses:** lançamentos existentes mais fixos projetados.
- **Alertas inteligentes** (até 5): gasto incomum (mais de 50% acima do mês anterior e mais de R$ 100 de diferença) e orçamento entre 80% e 99%.
- **Fluxo de caixa diário** com saldo acumulado.
- **Simulador "e se":** corte percentual nas 8 maiores categorias.

## 12. Métricas

Calculadas no navegador: totais, realizado contra pendente, vencidos, despesas e receitas por categoria, tendência contra o mês anterior (top 8), dia com mais movimento, estatística por usuário. **Orçamento por categoria** por mês, com barra verde, âmbar a partir de 80% e vermelha acima de 100%. Limite zero apagava o orçamento, e ele não era copiado para o mês seguinte.

## 13. Metas

Título, alvo, prazo e ícone. "Adicionar valor" somava no navegador e gravava o total **[DEFEITO D15]** (duas pessoas somando juntas se sobrescreviam). O sino avisava quando a meta chegava ao alvo.

## 14. Boards, convites e membros

- Criar, renomear (dono) e excluir (dono, digitando o nome). Excluir apagava quase tudo em lotes, **[DEFEITO D10]** mas deixava orçamentos, metas e atalhos órfãos.
- Remover membro (dono). **[DEFEITO D17]** permitia remover o próprio dono da lista.
- Convite por e-mail, **[DEFEITO D14]** sem validar o e-mail, sem impedir convidar quem já é membro, sem duplicidade e sem expiração.
- Entrar por código: o usuário informava o código e criava um pedido que o dono aprovava.
- Aceitar, recusar e cancelar, com as regras de quem pode do item 5.
- **[DEFEITO D21]** lançamentos antigos sem board ficavam invisíveis.

## 15. Notificações (sino)

Em tempo real, agrupando vencidos, vencem amanhã, vencem em 3 dias, parciais com saldo, faturas com vencimento próximo, convites pendentes, pedidos por código e metas atingidas. Cada item abria a lista já filtrada. O "lido" não era gravado em banco.

## 16. Exportação

CSV do mês, com `;` como separador e vírgula decimal. **[DEFEITO D25]** o status saía com o código interno e o tipo só em português.

## 17. Segurança da v1

Toda escrita passava pelo servidor com checagem de membro. O banco bloqueava escrita direta do navegador. Textos eram cortados nos limites. Havia log JSON das ações no servidor. A v2 mantém a ideia e leva mais longe: o navegador nem fala com o banco (ver `../arquitetura.md`).

## 18. Decisões que a v1 deixou em aberto

- A dívida pertence sempre ao board, ou algumas devem ser pessoais?
- A fatura do cartão vira dívida, conta a pagar, ou os dois?
- Gerar parcelas marca a dívida como renegociada?
- A evolução do saldo devedor continua estimada?

A v2 responde essas perguntas em `../decisoes.md`.
