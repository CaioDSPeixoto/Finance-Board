# Produto: escopo funcional da v2

> Este documento inclui propostas futuras. No fluxo atual, o restante da fatura parcial segue como item da próxima fatura. Veja o [histórico](historico-de-entregas.md).

Descreve o que o Finance Board faz, para quem, e as regras de cálculo que o back-end precisa implementar. O desenho de telas está em `experiencia-de-uso.md`, a arquitetura em `arquitetura.md` e os dados em `modelo-de-dados.md`.

Regras fiscais, taxas e prazos legais citados são exemplos e **precisam ser conferidos em fonte oficial** antes de virarem comportamento. O sistema guarda esses valores em tabelas configuráveis, nunca fixos no código.

---

## 1. O que o mercado oferece hoje

Fontes consultadas (conteúdo resumido, nenhuma cópia literal). Parte são comparativos feitos por empresas concorrentes, então tratam-se como indício, não como dado neutro.

**Brasil**
- **Mobills:** cartões e contas, gráficos, metas, integração por Open Finance que importa faturas e transações, registro por WhatsApp só no plano PRO. [Ajuda Mobills sobre integração de cartão](https://ajuda.mobills.com.br/artigo/17288982976539-como-integrar-seu-cartao-de-credito-no-mobills-via-open-fina.html), [Como assinar](https://ajuda.mobills.com.br/artigo/360024891434-como-posso-assinar-o-mobills.html).
- **Organizze:** saldo, faturas e investimentos de vários bancos numa tela. Um comparativo diz que não tem plano gratuito desde 2022. [Organizze](https://www.organizze.com.br/), [comparativo de preços](https://www.ai-money.app/pt/blog/melhores-apps-controle-financeiro-2026/).
- **Outros citados nos comparativos:** Minhas Economias, FinVibe, iMoney. O FinVibe se apresenta com classificação por essencialidade (Essencial, Necessário, Extra), alerta de percentual da renda comprometida, alertas por WhatsApp e patrimônio com bens. [Comparativo do FinVibe](https://www.finvibe.app/blog/mobills-x-organizze-x-finvibe-x-minhas-economias-qual-o-melhor-app-de-financas) (fonte interessada).

**Internacional**
- **YNAB:** método de orçamento base zero, forte em quitar dívida. **Monarch:** painel da casa com patrimônio e investimentos. **Copilot:** automação e análise. [Comparativo](https://www.asianefficiency.com/technology/copilot-money-vs-monarch-vs-ynab/), [outro comparativo](https://weinvestsmart.com/best-budgeting-apps/).
- **Rocket Money:** foco em assinaturas e contas recorrentes. **Cleo:** coaching por chat. [Lista de ferramentas com IA](https://www.itechguides.com/top-5-ai-budgeting-tools-for-2026-which-app-fits-your-money-habits/).

### O que quase todos têm (obrigatório para ser competitivo)
Contas e cartões com fatura, categorias, recorrências, metas, orçamento, relatórios por categoria, lembretes, patrimônio (contas mais investimentos menos dívidas).

### O que é diferencial pago ou caro
Open Finance (importação automática), registro por WhatsApp, IA que categoriza ou conversa. Dão trabalho, custo e exigência de LGPD. Open Finance e WhatsApp **ficam fora da v2**. Um chat com IA está **planejado para depois** (ver `decisoes.md`).

### Onde o produto pode se destacar
Nos comparativos que consultei **não vi** simulação de "qual cartão usar para esta compra" nem uma **ordem de pagamento** do mês. Eles focam em registrar e mostrar relatório. Os dois itens abaixo são seu diferencial real:
1. Simulador de compra por cartão.
2. Ordem de pagamento e plano para organizar a vida financeira.

---

## 2. Contexto: a v1

O autor já usava um módulo financeiro em um projeto anterior (a v1): lançamentos com vencimento, categorias, cartões simples, dívidas e um planejamento básico. Esta v2 é um produto novo, separado, que **não migra dados** da v1 e corrige defeitos conhecidos dela (ver `requisitos-herdados-da-v1.md`). O que a v1 não tinha e a v2 acrescenta: fatura de cartão, simulador de compra, ordem de pagamento, modo reestruturação de dívidas, investimentos manuais e lembretes de obrigações anuais.

---
## 3. O que entra e o que sai da v2

**Entra (seu pedido):**
contas a pagar e receber, cartões com fatura e limite, parcelamento no cartão, simulador de compra, contas fixas, categorias, investimentos (versão manual), painel de análise, ordem de pagamento e plano de dívidas.

**Entra por necessidade técnica (pequeno):**
- **Conta** mínima (nome e saldo atual). Sem saber quanto há em conta hoje, a ordem de pagamento e o débito do cartão não funcionam.
- **Pagamentos como registro**, **centavos**, **duas datas** (competência e vencimento), **histórico de alterações**. São a base que elimina os defeitos.

**Sai da v2** (fora do escopo desta versão):
Open Finance, WhatsApp, chat com IA (planejado para depois), despesas compartilhadas com acerto, imposto de renda, anexos, multimoeda, cenários otimista e pessimista, simuladores avulsos (financiamento e aluguel versus compra), cotações automáticas, renda variável com preço médio.

**Famílias, papéis e convites** (compartilhar com outras pessoas) fazem parte da v2, com os papéis dono, editor e leitor.

---

## 4. Cada funcionalidade da v2

### 4.1 Contas a pagar e receber
- Lançamento: tipo (receita ou despesa), título, valor, **data de vencimento**, **data de competência** (padrão igual ao vencimento), categoria, conta de origem ou destino, cartão (opcional), observação, tags.
- **Pagamento é um registro** (valor, data, conta). Pode ser total, parcial ou em várias vezes. O saldo aberto é sempre calculado: `valor - soma dos pagamentos`.
- Ações: pagar, pagamento parcial (o restante permanece no **mesmo** lançamento, com o mesmo vencimento, ou pode ser **reagendado** para outra data), estornar pagamento, adiar (muda o vencimento, com histórico), editar, excluir (lógico).
- **Fim do status "movido".** Adiar vira alteração de vencimento no mesmo lançamento. Isso elimina D3, D4, D5 e a complexidade de itens carregados entre meses.
- Telas: lista do mês com resumo (a pagar, a receber, pago, recebido, vencido), filtros por status, categoria, cartão, texto e período.
- Valores em centavos, datas sem fuso, "hoje" no fuso do usuário.

### 4.2 Categorias
- Entidade com id, nome, tipo (receita ou despesa), cor, ícone e **essencial (sim ou não)**.
- Padrão de fábrica: moradia, alimentação, transporte, saúde, educação, lazer, assinaturas, impostos, cartão, dívidas, salário, outros. O usuário edita.
- Renomear não afeta histórico. Excluir exige mover os lançamentos para outra categoria.
- O campo "essencial" alimenta a ordem de pagamento (seção 4.8) e o painel (4.7).

### 4.3 Contas fixas
- Serve para aluguel, condomínio, luz, água, internet, celular, escola, plano de saúde, assinaturas e **também entradas** (salário, aluguel recebido).
- **Feito (v2.0):** título, gasto ou entrada, valor, "o valor muda todo mês", categoria, conta, dia do vencimento (dia 31 em mês curto vira o último dia), mês de início e mês de fim opcional. O app gera as contas do mês atual e dos 11 seguintes, e completa a janela ao abrir o Início.
- **Valor que muda** (luz, água): a conta nasce com o valor aproximado. Ao pagar, o app pede o valor real, corrige a conta e registra o pagamento. Os meses seguintes continuam com o valor aproximado.
- **Editar** vale do mês atual em diante, só nas contas ainda não pagas e só no que mudou. **Pausar** retira as contas futuras não pagas, **retomar** recria e também reabre um fixo encerrado. **Encerrar** (com confirmação) define o último mês e retira as não pagas depois dele. **Excluir** é só do dono. Conta que você excluiu à mão não volta.
- **Depois:** frequência anual, bimestral e trimestral, "dia útil N", reajuste anual por percentual e conta fixa paga no cartão (entra com os cartões).

### 4.4 Cartões, fatura e limite
Regras que **não existem hoje** e precisam existir:

- **Cartão:** nome, últimos 4 dígitos, limite, dia de fechamento, dia de vencimento, conta de pagamento padrão. Cartão de débito aponta para uma conta.
- **Em qual fatura cai uma compra:** compra feita **até o dia do fechamento** entra na fatura que fecha neste mês. Compra **depois do fechamento** entra na fatura do mês seguinte.
- **Quando vence a fatura:** se o dia de vencimento é **maior** que o de fechamento, vence no mesmo mês do fechamento. Se for **menor ou igual**, vence no mês seguinte. Exemplo: fecha dia 25 e vence dia 5, então a fatura que fecha em 25/03 vence em 05/04.
- **Fatura é um objeto:** cartão, mês, fechamento, vencimento, total, valor pago, estado (aberta, fechada, paga, parcial, vencida). O usuário vê a fatura atual, as próximas e as anteriores.
- **Pagar a fatura** é uma **transferência** da conta para o cartão: baixa as compras da fatura, não cria despesa nova e **devolve o limite**. Isso acaba com o risco atual de contar a compra duas vezes.
- **Limite comprometido** = compras de faturas ainda não pagas + **parcelas futuras ainda não faturadas**. Limite disponível = limite menos comprometido. Pode ficar negativo. Nos cartões com limite extra, o que passa do limite vira **excedente com juros próprios** (seção 9.10b).
- **O caixa sai no vencimento da fatura**, não na data da compra. A previsão e a ordem de pagamento usam essa data.
- **Pagamento parcial da fatura:** o restante vira uma dívida do tipo cartão, com taxa informada pelo usuário (ver 4.9).
- Alertas: fechamento próximo, vencimento próximo, uso acima de um percentual do limite, limite estourado.
- Mostrar o **melhor dia de compra** (dia seguinte ao fechamento).

### 4.5 Parcelamento no cartão
- Compra parcelada: N parcelas, cada uma na **fatura sucessiva** a partir da fatura de origem. Valor dividido em centavos, as primeiras parcelas recebem o centavo que sobra.
- Cada parcela guarda a **data da compra** original (competência) e o número da parcela. Ver todas as parcelas de uma compra, com situação de cada uma.
- O limite fica comprometido pelo **total** restante até as parcelas serem faturadas e pagas (configurável por cartão, porque os emissores diferem).
- Parcelas com juros: opção "tem juros" (informa o valor da parcela). O sistema calcula a **taxa efetiva** e mostra o custo.
- Parcelamento sem cartão (boleto, carnê): mesma regra por vencimento mensal, limitando ao último dia do mês (D1).
- Antecipar parcelas, excluir uma parcela, excluir todas: com histórico.

### 4.6 Simulador de compra e melhor cartão (novo)
**Entrada:** valor, número de parcelas, data, categoria, e (opcional) desconto à vista, parcelas com juros.
**Para cada cartão cadastrado, calcula:**
1. **Em qual fatura cai** e **quando vence** (regra 4.4).
2. **Dias até pagar** (vencimento menos data da compra). Quanto mais, melhor para o caixa.
3. **Cabe no limite?** limite disponível antes e depois, percentual de uso depois.
4. **Peso nas faturas futuras:** valor da parcela somado ao que já está em cada fatura.
5. **Impacto no saldo previsto:** a data de vencimento da fatura deixa o saldo projetado negativo? Em que dia?
6. Opcional: cashback ou benefício informado pelo usuário no cartão.

**Saída:**
- **Ranking de cartões** com a **recomendação e o motivo escrito** ("Cartão A: cabe no limite, vence em 38 dias, não deixa o saldo negativo").
- **Alertas:** estoura o limite, cai em fatura que já está pesada, deixa o saldo negativo.
- **Comparativo à vista versus parcelado:** se informado desconto à vista e o rendimento esperado do dinheiro (padrão: taxa do CDI configurável), mostra qual custa menos em valor presente. Se há juros nas parcelas, mostra a taxa efetiva.
- **Alternativas além do cartão:** "esperar a próxima fatura" (comprar depois do fechamento joga o pagamento 1 mês à frente), "reduzir o número de parcelas", "usar menos de um cartão".
- Botão **"efetivar compra"** cria o lançamento já com o cartão e as parcelas simuladas.
- Não grava nada enquanto é só simulação.

Todos os números são explicáveis: a tela mostra a conta feita. Critérios de desempate configuráveis: prioridade ao prazo, ao limite livre ou ao cashback.

### 4.7 Análise (painel)
Poucos blocos, todos com valores explicáveis:
1. **Hoje:** saldo das contas, a pagar nos próximos 7 e 30 dias, a receber, vencidos.
2. **Mês:** receitas e despesas realizadas e previstas, saldo previsto no fim do mês, gasto diário que ainda cabe.
3. **Cartões:** por cartão, fatura atual, vencimento, limite usado e disponível.
4. **Categorias:** gasto por categoria contra o mês anterior e contra o orçamento (se houver).
5. **Previsão:** saldo projetado dia a dia nos próximos 3, 6 e 12 meses, com primeiro dia no vermelho e meses mais apertados. Fontes: lançamentos, contas fixas, parcelas, faturas e dívidas.
6. **Patrimônio:** contas mais investimentos menos dívidas e faturas abertas, com evolução.
7. **Saúde financeira:** comprometimento da renda (parcelas e dívidas sobre renda), taxa de poupança, **reserva em meses de despesa essencial**.
8. **Alertas:** vencidos, vencendo, fatura alta, limite, orçamento a 80%, gasto incomum, saldo negativo previsto.

O mercado usa os mesmos tipos de painel (patrimônio, categorias, alerta de renda comprometida), então a ideia é conhecida pelo usuário.

### 4.8 Ordem de pagamento e plano (novo)
Responde: **"tenho este dinheiro, estas contas e dívidas, o que pago primeiro?"**

**Entradas automáticas:** saldo das contas, receitas previstas até cada data, contas a pagar e parcelas de dívida com vencimento, faturas, e a classificação de cada categoria (essencial ou não).

**Regra de prioridade (padrão, explicada na tela):**
| Prioridade | O quê | Por quê |
|---|---|---|
| 1 | Essenciais com consequência imediata: moradia, luz, água, saúde, alimentação, transporte para trabalhar | corte de serviço, perda de moradia |
| 2 | Dívidas com garantia ou desconto automático: financiamento de veículo ou imóvel, consignado | risco de perder o bem |
| 3 | Dívida mais cara **em atraso** (rotativo, cheque especial, atraso com juros e multa) | cresce mais rápido |
| 4 | Dívidas **negativadas** (por maior custo) | recupera acesso a crédito |
| 5 | Parcelas e faturas em dia | evitar entrar em atraso |
| 6 | Não essenciais e assinaturas | candidatos a **cancelar ou adiar** |

Dentro de cada nível, ordena pelo vencimento mais próximo e depois pelo custo (taxa) maior.

**Saídas:**
1. **Plano deste mês:** lista numerada de "pague isto, nesta data, com este valor", marcando **o que cabe** com o dinheiro disponível e **o que fica faltando**. Cada linha explica o motivo da posição.
2. **Quando falta dinheiro:** sugere (a) adiar o item de menor consequência, (b) pedir renegociação e para qual dívida, (c) cortar categorias não essenciais e quanto isso libera, (d) qual receita precisa entrar e em que data.
3. **Plano de quitação de dívidas:** estratégia recomendada com escolha entre **avalanche** (maior taxa primeiro, menor custo total), **bola de neve** (menor saldo primeiro, mais motivação) e **híbrida** (a ordem da tabela acima, padrão). Mostra data prevista de quitação, total de juros e economia contra pagar só o mínimo, mês a mês.
4. **Simulador de negociação:** dado o desconto à vista oferecido, compara com manter a dívida e com o parcelamento proposto.
5. Aviso permanente: são sugestões calculadas pelas regras mostradas, não aconselhamento financeiro profissional.

**Dados que dívida precisa ter:** taxa de juros mensal (obrigatória para simular), valor da parcela, parcelas restantes, em atraso (derivado), negativada (sim ou não), tem garantia (sim ou não), consequência do não pagamento (informativa). Hoje a plataforma não grava juros, o que deixa a estratégia atual sem valor real (D12).

### 4.9 Dívidas (suporte à 4.8)
- Cadastro com os campos acima. Status derivado (D11).
- Pagamento de dívida é um registro e baixa a saída da conta.
- Acordo: registrar renegociação cria a **nova** dívida e marca a antiga como renegociada, em vez de editar a mesma e perder o histórico.
- Dívida de fatura de cartão: vem do pagamento parcial (4.4).

### 4.10 Investimentos (versão simples, manual)
Escopo da fase 1. Sem cotações automáticas, sem imposto calculado.
- **Aplicação:** nome, classe (renda fixa, tesouro, poupança, ações, FIIs, fundos, cripto, previdência, outros), instituição, conta de origem.
- **Movimentos:** aporte (sai de uma conta, é transferência e não despesa), resgate (entra em uma conta), rendimento e proventos.
- **Valor atual** informado por você, com data. O sistema guarda o histórico. Aparece "atualizado há N dias".
- **Rentabilidade simples:** (valor atual + resgates - aportes) em relação aos aportes, no período.
- **Alocação** por classe e por instituição. **Total investido** e evolução.
- **Reserva de emergência:** quanto do investido é de liquidez imediata e quantos meses de despesa essencial cobre.
- **Aporte mensal planejado:** entra na previsão como saída, sem contar como despesa.
- **Ligar a metas** (viagem, entrada de imóvel, reserva).
- Aviso permanente: não é recomendação de investimento.
- Estimativa de renda fixa com imposto, cotações e preço médio de ações ficam para depois.

### 4.11 Metas (pequena melhoria)
Meta aponta para uma aplicação ou conta (o valor atual vem de lá). Mostra quanto guardar por mês e a data prevista. Aporte é registro (D15).

### 4.12 Lembretes de obrigações anuais e de benefícios a receber (novo)

Sem Open Finance, o sistema **não consegue saber** o seu saldo de FGTS nem se há um benefício liberado. O que ele faz é **lembrar com base em calendário e em dados que o usuário informa**, e mostrar o efeito na previsão.

**A) Obrigações anuais (saídas previsíveis)**
Catálogo de modelos, que o usuário ativa e preenche:
| Modelo | Observação |
|---|---|
| IPTU | calendário e desconto à vista variam por **município** |
| IPVA | calendário por **estado** e final da placa |
| Licenciamento do veículo | por estado e final da placa |
| Seguro do carro ou da casa, anuidade de cartão, plano anual | vencimento do contrato |
| Imposto de renda (prazo de entrega e eventual imposto a pagar) | calendário nacional |
| Matrícula e material escolar, condomínio extra, reformas | informado pelo usuário |

- O usuário informa **mês e dia de vencimento, valor estimado e se tem cota única com desconto ou parcelamento**. O sistema **não traz o calendário oficial sozinho**, porque ele muda por cidade e por estado. Ele traz o modelo e um aviso "confira a data no site da prefeitura ou do Detran".
- Cria um **evento recorrente anual** (usa a recorrência da seção 4.3, com frequência anual) que entra na previsão como saída certa na data.
- **Lembretes escalonados:** 60, 30, 7 e 1 dia antes (configurável). Aparecem no painel e no sino, e por e-mail se o usuário ativar.
- **Cota única versus parcelado:** abre o simulador de à vista contra parcelado (4.6), com o desconto informado, e mostra qual sai mais barato. O sistema avisa se pagar à vista exigiria usar crédito caro.
- **Antecipação de caixa:** um aviso "faltam 60 dias para o IPVA de R$ X, separe R$ Y por mês" ligado a uma meta.

**B) Benefícios e valores a receber (entradas possíveis)**
| Item | O que o sistema faz |
|---|---|
| **FGTS** | O usuário informa o saldo e a data da última conferência. O sistema mostra "atualizado há N dias" e lembra de conferir no app oficial. Mostra o uso possível: amortizar o financiamento imobiliário (seção 9.11) e, se aplicável, o saque-aniversário (campo para marcar se optou, e o mês) |
| **13º salário** | Entrada prevista em duas parcelas (a data é configurável). Como a renda é fixa, o sistema calcula uma estimativa pelo salário informado |
| **Férias** | Entrada ou saída prevista no mês informado |
| **Restituição do imposto de renda** | Valor e lote informados por você. Só entra na previsão depois de marcado como **confirmado** |
| **Abono salarial (PIS/Pasep)**, **PLR**, **bônus** | Lembrete por calendário e valor informado. A elegibilidade é do governo ou da empresa, o sistema **não decide** |
| **Valores esquecidos em bancos** | Lembrete anual para consultar o serviço oficial do Banco Central (Valores a Receber), com link. A conferência é do usuário |
| **Cashback e reembolsos** | Entrada informada pelo usuário |

- Cada benefício tem **nível de certeza**: *estimado*, *provável* ou *confirmado*. A previsão base **conta só os confirmados**. Os estimados aparecem em separado ("se entrar, o saldo melhora em R$ X"), para o usuário não se iludir com dinheiro que não existe.
- **Destino sugerido:** quando um benefício é confirmado, o sistema sugere onde aplicar pela ordem de prioridade da 4.8 (por exemplo, pagar a dívida mais cara, ou o IPVA), mostrando a economia de juros de cada opção. Quem decide é o usuário.
- **Avisos de segurança:** o sistema nunca pede senha de gov.br, banco ou FGTS e não acessa essas contas. Mostra links oficiais para o usuário conferir lá.

**C) Como isso funciona na prática, sem integração**
1. Ao configurar, o usuário responde um questionário curto ("tem carro? imóvel próprio? estado e cidade? tem FGTS?") e o sistema ativa os modelos que fazem sentido.
2. O usuário informa os valores e datas **uma vez por ano**. O sistema repete todo ano e pede confirmação do valor.
3. As datas oficiais de calendário (IPVA, IPTU, abono) ficam em uma **tabela de calendário editável**, com fonte e data da última conferência por item. A manutenção dessa tabela é trabalho humano. Se ficar desatualizada, o sistema avisa "calendário de [ano] não conferido".

**D) Exemplos de modelos de lembrete**

*IPTU.* Calendário, desconto e parcelamento variam por município. O modelo guarda: município, mês de emissão, data limite das condições especiais, percentual de desconto da cota única, percentual do parcelamento curto, número máximo de parcelas sem juros e uma marca "tenho débito municipal" (que pode afetar o desconto de bom pagador). Os valores aparecem como sugestão e o usuário confirma na guia.
- O simulador compara cota única com desconto contra parcelamento sem juros. Para quem usa crédito caro, pagar à vista só compensa se o dinheiro não vier de cartão ou de excedente. Se vier de caixa livre, o desconto costuma ser um bom retorno. O sistema mostra a conta com os números do usuário.
- Débito municipal em atraso pode tirar o desconto e travar certidões. O painel destaca isso.

*FGTS.* O sistema não consegue ler o saldo (não há integração com bancos nem com o governo). Por isso o usuário informa e o sistema lembra.
- Cadastro: saldo, data da conferência, salário bruto (só para estimar o depósito mensal do empregador; conferir a regra), e a situação do saldo (livre para saque, disponível só para uso em financiamento, ou bloqueado).
- Projeção simples: saldo estimado em N meses somando os depósitos estimados, sem calcular rendimento.
- **Saque-aniversário**, para quem optou por ele: entrada anual prevista no mês do aniversário, com valor estimado por uma tabela por faixa de saldo (configurável, com fonte e data de conferência) e nível de certeza *estimado* até o banco confirmar. Avisos: em demissão sem justa causa só a multa pode ser sacada, e existe empréstimo que antecipa parcelas do saque. Para quem já tem dívida cara, o sistema trata a antecipação como mais uma dívida e mostra o custo, nunca a recomenda sozinha.
- **Uso do FGTS para amortizar financiamento habitacional:** o sistema monta uma lista de conferência das condições (tempo de trabalho sob o regime, parcelas em dia, contrato no sistema habitacional, intervalo entre usos, não ter outro financiamento habitacional ativo) e só mostra a simulação de economia quando o usuário marca todas. A elegibilidade é da instituição financeira. O sistema mostra o caminho e o link e não afirma que o uso é permitido.
- Comparação que o sistema faz: usar o saque anual para pagar a dívida mais cara (efeito imediato) contra usar o saldo para amortizar o financiamento (efeito de longo prazo).
- O salário bruto fica só no cadastro do usuário, nunca em logs nem em documentos.

**Pontos de atenção**
- Calendários e regras mudam por ano, município e estado. O sistema não pode afirmar datas ou direitos por conta própria.
- A elegibilidade a benefícios (abono, saque, programas do governo) é decidida pelo órgão responsável. O sistema só lembra e simula.
- Lembrete sem dado é ruído. Por isso o questionário inicial decide o que aparece.

---

## 5. Modelo de dados mínimo da v2

| Entidade | Campos principais |
|---|---|
| Usuário | id, nome, e-mail, fuso |
| Conta | id, nome, tipo, saldo inicial, ativa |
| Categoria | id, nome, tipo, essencial, cor, ícone |
| Cartão | id, nome, últimos 4, limite, dia de fechamento, dia de vencimento, conta de pagamento, ativo |
| Fatura | id, cartão, mês, fechamento, vencimento, total (derivado), pago (derivado) |
| Lançamento | id, tipo, título, valor (centavos), vencimento, competência, categoria, conta, cartão, fatura, compra de origem, parcela (n de N), recorrência, tags, observação, excluído em |
| Pagamento | id, lançamento, valor, data, conta |
| Transferência | id, origem, destino, valor, data, tipo (entre contas, pagamento de fatura, aporte, resgate) |
| Recorrência | id, modelo de lançamento, frequência, dia, início, fim, valor estimado ou fixo, reajuste, pausada |
| Dívida | id, credor, tipo, saldo, taxa mensal, parcela, parcelas restantes, vencimento, negativada, garantia, status (derivado, mais renegociada e quitada) |
| Aplicação | id, nome, classe, instituição, conta |
| Movimento da aplicação | id, aplicação, tipo (aporte, resgate, rendimento), valor, data |
| Avaliação da aplicação | id, aplicação, data, valor |
| Meta | id, nome, alvo, prazo, vínculo (conta ou aplicação) |
| Modelo de lembrete | id, tipo (obrigação ou benefício), nome, regra de calendário, fonte, última conferência |
| Evento anual do usuário | id, modelo, vencimento, valor estimado, cota única com desconto, certeza (estimado, provável, confirmado), lembretes |
| Saldo informado (FGTS) | id, valor, data da conferência, saque-aniversário (sim ou não), mês |
| Orçamento | id, categoria, mês, limite |
| Histórico | quem, quando, entidade, antes, depois |

Tipos: valores em centavos inteiros, datas de vencimento tipo data, instantes em UTC.

---

## 6. Regras de cálculo novas (para o time implementar e testar)

- `abertoDoLançamento = valor - soma(pagamentos)`.
- `faturaDaCompra(dataCompra, diaFechamento)`: se `dia(dataCompra) <= diaFechamento`, mês da compra; senão, mês seguinte (limitando o dia ao último do mês).
- `vencimentoDaFatura`: mês do fechamento se `diaVencimento > diaFechamento`, senão mês seguinte. Limitar ao último dia do mês.
- `limiteComprometido(cartão) = soma(abertoDasCompras ainda não pagas em faturas não pagas) + soma(parcelas futuras não faturadas)`.
- `diasAtéPagar = vencimentoDaFatura - dataCompra`.
- `saldoProjetadoNoDia(d) = saldoInicialDasContas + soma(entradas com vencimento até d) - soma(saídas com vencimento até d)`, com cartão contando no **vencimento da fatura**.
- `taxaEfetivaDoParcelamento`: resolver a taxa que iguala o valor à vista ao valor presente das parcelas.
- `reservaEmMeses = investimentosLíquidos + saldoDasContas / médiaMensalDeDespesasEssenciais`.
- Parcelas: distribuir centavos, `base = piso(total / N)`, primeiras `resto` parcelas recebem +1 centavo.
- Soma de meses: limitar ao último dia do mês.

Esses cálculos ficam num módulo de funções puras, no back-end. Não há testes automáticos por decisão atual: os critérios de aceite da seção 8 servem de roteiro de validação manual e de ponta a ponta. As regras da v1 (parcial carregado, `moved`) não servem de modelo.

---

## 7. Fases

| Fase | Entrega | O que o usuário ganha |
|---|---|---|
| **v2.0 Base** | Contas, categorias com id, lançamentos com pagamentos, contas fixas, histórico, painel básico (4.1 a 4.3, 4.7 parcial) | O que já usa, sem erros |
| **v2.1 Cartões** | Cartão, fatura, limite, parcelamento no cartão, alertas (4.4, 4.5) | Controle de limite de verdade |
| **v2.2 Decisão** | Simulador de compra, ordem de pagamento, plano de dívidas, previsão por dia (4.6, 4.8, 4.9, 4.7 completo) | O diferencial |
| **v2.3 Investimentos** | Aplicações, movimentos, reserva, patrimônio, metas ligadas (4.10, 4.11) | Visão completa |

A v2.2 precisa da v2.1 (fatura) e da v2.0 (pagamentos e contas). Por isso essa ordem.

---

## 8. Critérios de aceite principais

- Pagar fatura **não** duplica despesa e devolve o limite.
- Compra no dia seguinte ao fechamento cai na fatura seguinte. Validar em fechamentos 28, 30, 31 e meses curtos.
- Compra de R$ 100,00 em 3 parcelas gera 33,34 + 33,33 + 33,33, soma exata.
- Parcela iniciada em 31/01 cai em 28/02 (ou 29/02) e 31/03.
- Adiar um lançamento muda só o vencimento, mantém o histórico e não cria outro lançamento.
- Estorno de pagamento volta o saldo aberto sem apagar o registro.
- Simulador não grava nada. Efetivar grava exatamente o que foi simulado.
- A ordem de pagamento nunca coloca não essencial acima de essencial sem aviso, e mostra o motivo de cada posição.

---

## 9. Cenário de uso: ciclo de crédito sobre crédito

> Os exemplos numéricos e as fontes de consulta do caso real do autor ficam fora do repositório, em `docs/perfil-pessoal.md` (ignorado pelo git).

Muitos usuários chegam ao produto no meio de um ciclo: falta dinheiro para uma conta, a conta é paga no crédito de um cartão (boleto ou Pix no crédito, com taxa e juros), a fatura cresce, falta dinheiro de novo e outra conta vai para outro cartão. Soma-se a isso financiamentos e empréstimos. O que falta é **enxergar com clareza a saúde financeira** e quebrar o ciclo.

Não há integração com bancos (Open Finance): todo dado é lançado à mão.

### 9.1 Por que as ferramentas comuns não resolvem isso
- Um app comum registra "conta de luz R$ 300 paga no cartão" como **uma compra normal** no cartão. A taxa de pagar boleto no crédito some no meio da fatura, e a dívida nova parece consumo.
- Ninguém vê que o gasto do cartão **não é consumo, é rolagem** de uma obrigação anterior.
- Pagar o mínimo do cartão e jogar o resto no rotativo ou em outro cartão aparece como "fatura paga", não como dívida crescendo.
- A ordem de pagamento e o plano da seção 4.8 não funcionam se a causa for déficit estrutural (gasta mais do que ganha). Só adiam.

### 9.2 Funcionalidade nova: pagar conta com cartão
Ao pagar uma conta (boleto, Pix, convênio) a opção "pagar com cartão" pede:
- cartão usado;
- **valor total cobrado** no cartão (ou a taxa percentual), número de parcelas;
- o sistema calcula o **custo financeiro** = total cobrado menos valor da conta.

O que o sistema grava:
1. A **conta é baixada como paga**, com forma de pagamento "crédito".
2. Uma **compra no cartão** pelo valor total cobrado, distribuída nas faturas (regras 4.4 e 4.5), marcada com **origem = pagamento de conta**.
3. Um lançamento de **juros e taxas** (categoria própria, não essencial) com o custo financeiro.

Efeitos nas análises:
- O gasto do cartão passa a separar **consumo** e **rolagem de conta**.
- O custo financeiro entra num total próprio (mês e 12 meses).
- O limite do cartão fica comprometido, a fatura futura aumenta e a previsão enxerga a saída no vencimento.

### 9.3 Simulador "como pago esta conta?"
Para uma conta que não cabe no caixa, compara com números **informados pelo usuário** (o sistema não inventa taxas):
| Opção | Custo calculado |
|---|---|
| Pagar no cartão X em N vezes | taxa cobrada + efeito na fatura e no limite |
| Atrasar a conta | multa e juros de mora informados (padrão editável), e **consequência** (corte de serviço, negativação) como aviso |
| Empréstimo ou cheque especial | taxa informada |
| Pagar parte agora e negociar o resto | valor e prazo informados |
| Usar o dinheiro de outra conta menos urgente | quanto atrasa e o que isso gera |

Mostra a **taxa efetiva mensal** de cada uma e um aviso quando a opção é um cartão que já está acima de um percentual do limite. Boleto de serviço essencial com risco de corte pesa diferente de boleto sem consequência: usa o campo essencial e o campo consequência da dívida.
Os percentuais padrão de multa e mora de boleto variam por credor e contrato, então ficam como valores editáveis e **precisam ser confirmados** antes de virarem padrão.

### 9.4 Mapa da dívida (quem paga quem)
Tela que desenha o ciclo:
- Cartão A, B, C com saldo da fatura, rotativo e parcelamentos.
- Setas de **rolagem**: "R$ 800 da fatura A foram pagos com crédito do cartão B".
- Empréstimos e financiamentos com parcela, saldo e taxa.
- **Dívida total** e como ela mudou nos últimos meses.
Alimentada pelas compras com origem "pagamento de conta" e por um campo "paguei esta fatura com..." no pagamento de fatura.

### 9.5 Financiamentos e empréstimos
Cadastro: tipo (financiamento de veículo, imóvel, empréstimo pessoal, consignado, crédito do cartão parcelado), valor contratado, saldo devedor atual, **taxa mensal**, **CET** se tiver, valor da parcela, parcelas pagas e restantes, vencimento, garantia (sim ou não), banco.
- Tabela de amortização estimada (Price ou SAC) para ver quanto da parcela é juros.
- **Simulador de quitação antecipada:** quanto economiza se pagar X agora, ou quitar tudo, com redução proporcional dos juros (a regra legal de desconto na liquidação antecipada deve ser conferida antes de usar como padrão).
- **Simulador de consolidação:** juntar dívidas caras em uma de custo menor, informando a taxa oferecida e o prazo, e mostra se a **parcela cai** e quanto o **total pago** muda (parcela menor com prazo maior pode custar mais no total).
- Aviso quando a parcela dos financiamentos e empréstimos passa de um percentual da renda (faixa de referência editável).

### 9.6 Painel de saúde financeira (a tela principal)
Um **termômetro geral** (verde, amarelo, vermelho) e a **causa principal** escrita em uma frase. Embaixo, oito indicadores, cada um com valor, fórmula visível e faixa:

| # | Indicador | Pergunta que responde |
|---|---|---|
| 1 | **Resultado estrutural do mês** = receitas - despesas essenciais - parcelas de dívida | Eu fecho o mês sem usar crédito? |
| 2 | **Lacuna mensal** = quanto falta para o resultado estrutural ficar em zero | Quanto preciso cortar, ganhar ou renegociar? |
| 3 | **Dependência de crédito** = % das contas do mês pagas com crédito ou rolagem | Estou financiando o consumo básico? |
| 4 | **Custo financeiro** = juros e taxas pagos no mês e em 12 meses, e projeção se nada mudar | Quanto o ciclo me custa? |
| 5 | **Dívida total e tendência** (subindo ou descendo nos últimos meses) | Estou me afundando ou saindo? |
| 6 | **Comprometimento da renda** = parcelas de empréstimo, financiamento e mínimo de cartão sobre renda líquida | Há folga? |
| 7 | **Uso total do limite dos cartões** | Quanto crédito ainda tenho? |
| 8 | **Primeiro dia previsto no vermelho** e reserva em meses | Em quantos dias acaba o dinheiro? |

Faixas de alerta são **referências configuráveis** (por exemplo, comprometimento de renda com dívidas costuma ser tratado como atenção perto de 30% e crítico acima de 40%, valores a confirmar). A tela explica por que cada cor foi atribuída.

### 9.7 Diagnóstico: fluxo ou dívida?
O sistema separa o tipo de problema, porque a solução é diferente:
- **Problema de fluxo** (resultado estrutural negativo): ganha menos do que as despesas essenciais mais parcelas. Pagar por ordem de prioridade só adia. A tela mostra a **lacuna mensal** e a lista de alavancas, cada uma com o efeito estimado na lacuna:
  1. cortar categorias não essenciais (quanto libera);
  2. renegociar ou alongar parcelas (nova parcela, e custo total maior);
  3. consolidar dívidas caras (9.5);
  4. aumentar renda ou vender bens (valor informado);
  5. cancelar assinaturas (lista detectada nas recorrências).
- **Problema de dívida** (resultado positivo, mas juros altos consomem o saldo): a prioridade é **quitar a dívida mais cara** e fechar as portas do crédito caro. A estratégia da seção 4.8 entra aqui.

### 9.8 Plano em etapas
1. **Mapear:** cadastrar todos os cartões, financiamentos e empréstimos com taxa e parcela (checklist guiado que mostra o que falta).
2. **Parar o vazamento:** opcional "teto de crédito para pagar contas" por mês. Ao tentar pagar uma conta no cartão, o sistema mostra o custo e as alternativas antes de gravar.
3. **Fechar a lacuna:** escolher alavancas até a lacuna chegar a zero (9.7).
4. **Pagar por prioridade:** ordem de pagamento do mês (4.8), agora com o dinheiro que sobra.
5. **Colchão:** formar uma reserva mínima para parar de usar crédito em imprevistos.
6. **Acompanhar:** linha do tempo de marcos (primeiro mês sem pagar conta no crédito, primeiro cartão zerado, dívida total abaixo do mês anterior).

### 9.9 Como lançar sem Open Finance
- **Lançamento rápido** no celular: valor, categoria e cartão em poucos toques. O fluxo "pagar conta no cartão" da 9.2 é o mais importante.
- **Importar arquivo** da fatura e do extrato (CSV ou OFX que o próprio banco permite baixar): isso não é Open Finance, não precisa de contrato com terceiros, e reduz a digitação. Entra com tela de conferência antes de gravar. Fica como melhoria depois da v2.2.
- **Conferência da fatura:** o usuário informa o total da fatura do banco e o sistema mostra a diferença para o que foi lançado.

### 9.10 Decisões de desenho

**a) Taxa do cartão desconhecida: usar a "taxa observada".**
Em geral o usuário não conhece a taxa do cartão, só vê o total cobrado. O sistema calcula a taxa a partir dos próprios lançamentos:
- Entrada: valor da conta, total cobrado e **número de parcelas** (campo obrigatório).
- Cálculo: taxa efetiva mensal `i` que satisfaz `valor da conta = parcela x (1 - (1 + i)^-N) / i`, com `parcela = total cobrado / N`.
- O mesmo acréscimo parece igual na tela, mas o custo por mês muda muito com o número de parcelas: um acréscimo cobrado em 1 vez (paga na próxima fatura) equivale a uma taxa mensal várias vezes maior que o mesmo acréscimo em 12 vezes. É isso que o sistema mostra.
- O cartão guarda a **taxa observada** (a mais recente e a média) e a usa nas simulações enquanto o usuário não informar a taxa contratual, que é opcional no cadastro.

**b) Limite extra do cartão (excedente) com juros mais altos.**
Alguns cartões permitem passar do limite pagando juros bem maiores. Isso vira parte do modelo do cartão:
- Campos: **limite extra** (quanto pode passar) e **taxa do excedente** (mensal, opcional; se vazia, usa a taxa observada).
- Regras: `usoDentroDoLimite = min(comprometido, limite)`; `excedente = min(max(comprometido - limite, 0), limiteExtra)`; `custoEstimadoDoExcedente = excedente x taxa do excedente`.
- Na tela do cartão: três faixas na barra de uso (dentro do limite, no excedente, acima do limite extra) e o aviso do custo mensal estimado de juros do excedente.
- No simulador de compra (4.6) e no de pagar conta (9.3): a opção só é "segura" se **não** gera excedente. Se gerar, o custo extra entra na comparação e o motivo aparece escrito.
- Na ordem de pagamento (4.8): o excedente é tratado como dívida de maior custo e vai para o nível 3 da tabela (dívida cara em atraso).
- Ponto em aberto: o banco cobra o juro do excedente desde a compra ou só na fatura? Até o usuário descobrir, o sistema assume o caso mais caro (desde a compra) e calcula a taxa observada na primeira fatura em que isso aparecer.

**c) Financiamento e empréstimo.**
Cadastro completo desde a v2.0 (seção 9.5), com a taxa informada pelo usuário. No financiamento imobiliário, a parcela costuma ter componentes além dos juros (seguros e tarifas) e o saldo pode ser corrigido por índice, então o cadastro tem campos opcionais: sistema de amortização (SAC ou Price), indexador (por exemplo, TR) e a parte da parcela que é seguro e tarifa.

**d) Renda fixa ou variável.**
Com renda fixa, a previsão usa o valor fixo. Com renda variável, usa a média dos últimos meses (decisão a confirmar). Em ambos os casos, se a renda real do mês veio menor que a prevista, o painel avisa.

**e) Teto de crédito para contas.**
Fica na v2.1. Ao pagar uma conta no cartão, o sistema mostra o custo, as alternativas e, se o total do mês passar do teto definido, pede confirmação explícita antes de gravar. O teto é por mês e por usuário.

### 9.11 Dívida muito acima da renda: modo reestruturação

Quando a **dívida total é muito maior que a renda**, ordenar pagamentos não basta, porque o dinheiro não alcança nem o mínimo. O sistema tem um **modo reestruturação**, ativado automaticamente quando a lacuna mensal (9.6, indicador 2) é negativa e a dívida total passa de um múltiplo da renda anual (limite configurável).

**O que o modo reestruturação faz:**
1. **Separa as dívidas por natureza**, porque cada uma tem tratamento diferente:
   - *Com garantia* (financiamento do imóvel): risco de perder o bem. Não entra na renegociação em massa de cartões. O imóvel é prioridade de pagamento e merece cuidado próprio (item 4).
   - *Crédito rotativo, excedente e parcelamento de fatura* (cartões): são as dívidas mais caras. Vão primeiro para renegociação e consolidação.
   - *Empréstimo pessoal*: taxa conhecida, comparar com consolidação.
2. **Mostra o tamanho do problema em números simples:** dívida total, renda anual, múltiplo, juros pagos por mês e quanto desse valor é "só juros, sem reduzir a dívida".
3. **Calcula o mínimo para viver** (essenciais do usuário) e quanto resta para dívida. Esse valor é a **capacidade real de pagamento**, não o que o credor cobra.
4. **Simula caminhos**, sempre com números do usuário:
   - **Consolidar** as dívidas de cartão em um empréstimo de custo menor (informa taxa e prazo oferecidos). Mostra a nova parcela e o total pago, com aviso de que prazo maior reduz a parcela mas pode aumentar o total.
   - **Renegociar com cada credor** (desconto à vista ou parcelamento): compara a proposta com a capacidade real.
   - **Financiamento do imóvel:** simular amortização para reduzir saldo, e uso de **FGTS** para amortizar quando permitido (reduzir o prazo ou a parcela). As regras do FGTS precisam ser **conferidas com o agente financeiro** antes de o sistema afirmar que o usuário pode usar.
   - **Vender ou liberar ativo** (veículo, investimento, bem) para abater dívida cara, com o valor informado pelo usuário.
   - **Aumentar renda**: efeito de uma renda extra informada sobre a lacuna.
5. **Plano em fases:** (1) parar de aumentar a dívida (teto de crédito, fim do pagamento de conta no cartão), (2) proteger o imóvel e os serviços essenciais, (3) renegociar ou consolidar as dívidas caras, (4) pagar pela ordem do plano, (5) reserva mínima.

**Orientação sobre superendividamento (informativa, não jurídica):**
O sistema mostra um cartão explicativo quando a dívida passa do limite do modo reestruturação. A Lei 14.181/2021 criou, no Código de Defesa do Consumidor, a repactuação de dívidas de consumo para quem não consegue pagar tudo sem comprometer o **mínimo existencial**: audiência com os credores (na Justiça ou no Procon) para propor plano de pagamento de até 5 anos. Fontes: [texto da lei](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14181.htm), [Ministério da Justiça](https://www.gov.br/mj/pt-br/assuntos/seus-direitos/consumidor/defesadoconsumidor/Superendividamento), [TJDFT sobre repactuação](https://www.tjdft.jus.br/consultas/jurisprudencia/jurisprudencia-em-temas/cdc-na-visao-do-tjdft-1/superendividamento/limitacao-de-descontos-em-ate-30-dos-rendimentos-do-devedor).
- O sistema **não diz que o usuário tem direito** nem recomenda ação judicial. Mostra a informação, o link e um relatório pronto (lista de dívidas, credores, valores, parcelas, renda e despesas essenciais) para levar ao Procon, à Defensoria ou a um advogado.
- O valor do mínimo existencial é definido por decreto e já mudou. Um dos textos que consultei cita R$ 600, que **pode estar desatualizado**. O sistema guarda esse número como configuração e exige conferência na fonte oficial.
- Em geral, essa via cobre **dívidas de consumo**. Financiamento com garantia e outros tipos podem ter regras próprias. Isso é para um advogado confirmar, não para o sistema decidir.

**Cuidado de produto:** nesse modo, a tela precisa ser calma e objetiva. Nada de pontuação alarmista. A primeira mensagem é "vamos mapear e proteger o essencial".

### 9.12 O que isso muda no plano de fases
| Fase | Mudança |
|---|---|
| v2.0 | Entra o cadastro completo de financiamentos e empréstimos com taxa e parcela, e as categorias essenciais |
| v2.1 | Entra "pagar conta com cartão" (9.2) junto com fatura e parcelamento |
| v2.2 | Entram painel de saúde (9.6), diagnóstico (9.7), mapa da dívida (9.4), simulador de pagar conta (9.3), consolidação e quitação antecipada (9.5), plano em etapas (9.8), **modo reestruturação (9.11)** com relatório de dívidas para exportar. O simulador de compra e a ordem de pagamento continuam. Importação de arquivo saiu da v2 (só lançamento manual) |
| v2.3 | Investimentos continuam por último. Para quem está no ciclo de dívida, ficam atrás de reserva e quitação |

---
