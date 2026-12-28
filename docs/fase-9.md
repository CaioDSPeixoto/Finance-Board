# Fase 9 — Importação e conciliação

Em Menu, abra Importar extrato ou fatura. Para contas, o fluxo existente exige lançar e pagar, compara o extrato com os lançamentos e permite registrar ou conciliar. Para cartões, é necessária a permissão de comprar. Quando há apenas uma opção permitida, ela já vem selecionada. A revisão exige valores visíveis.

## Fatura de cartão

1. Selecione um arquivo CSV ou OFX de até 1 MB e 500 linhas de movimentos, ou cole um CSV. Use uma única fatura em reais. O navegador lê UTF-8 ou Windows-1252 e envia apenas as compras confirmadas.
2. Confira cartão e mês do fechamento. Em CSV informe o sinal das compras. O OFX de cartão exige CCSTMTRS e considera débitos negativos. O extrato bancário usa STMTRS.
3. Selecione as compras, confira o total e o novo saldo. Marque as parcelas futuras desejadas antes de confirmar. Confira os pagamentos separadamente após terminar as compras.
4. Confirme apenas após verificar se valores consolidados já lançados incluem essas compras. Um fechamento com pagamento, saldo transferido ou aberto negativo bloqueia a importação de compras.

## Conciliação

A revisão bloqueia datas futuras ou posteriores ao fechamento, sinais opostos, descrições comuns de pagamentos e estornos, repetições de FITID no arquivo e coincidências de data, valor e descrição normalizada. Compras de mesmo valor na fatura exigem revisão individual. O arquivo pode conter duas compras legítimas idênticas. Nesse caso, confira e lance a segunda manualmente. Descrições diferentes, outros fechamentos e saldos consolidados impedem identificação segura. A conferência humana continua necessária.

Cada compra usa a rota existente com chave de idempotência por linha e saldo em aberto esperado. Uma falha interrompe a sequência e preserva as compras concluídas. Confira o saldo antes de retomar. O custo de gravação cresce por compra. Não há nova coleção, índice ou armazenamento do arquivo.

## Validação local

Auth e Firestore do projeto demo-finance-board. TypeScript da API e web, build Vite e conferência integrada em apps/api/scripts/conferencia-local.mjs concluídos. O cenário OFX de cartão de R$ 35 conferiu reenvio idempotente e rejeição de saldo desatualizado. A conferência bancária CSV e OFX também passou.

No navegador, um CSV colado com Loja de R$ 32,90 repetida, Cinema de R$ 20 e pagamento de R$ 100 resultou em duas compras e R$ 52,90 em aberto. A segunda leitura bloqueou todas as linhas. A validação não cobre particularidades de todos os emissores. Sem testes unitários ou acesso à produção.

## Compatibilidade com Nubank

CSV com date,title,amount aceita valores entre aspas com vírgula decimal e espaço após o sinal, como "- 10,50". Escolha compras positivas nesse formato. No OFX de cartão, compras negativas correspondem a despesas e créditos positivos ficam fora da importação.

A revisão mostra o saldo contábil LEDGERBAL/BALAMT, quando reconhecido. Para saldo não positivo, compara o valor devedor absoluto com o aberto previsto após a seleção. A diferença é informativa. Pagamentos no período podem pertencer a outra fatura. Não aplicar automaticamente nem usar pagamento parcial para simular antecipação, pois o fluxo parcial transfere o restante para o mês seguinte.

Validação com formatos equivalentes, apenas local. Comparados data, título e valor após inversão de sinal. Compras recebidas pela API de demonstração com descrições substituídas, conferência do limite utilizado e da segunda leitura nos dois formatos. Sem arquivos reais, identificadores ou valores pessoais no repositório.

## 9.2 — Conciliação de pagamentos

Em Importar fatura, termine primeiro as compras. Abra Conciliar pagamentos para comparar linhas de pagamento com as baixas não estornadas da fatura atual e da anterior. A consulta adicional ocorre ao expandir. Mesmo valor e dia bloqueiam novo registro nesses ciclos. A correspondência com a diferença para o saldo devedor OFX é sugestiva. Não há baixa automática.

Escolha a fatura e a conta efetivamente debitada. Verifique se a saída já foi lançada separadamente como despesa bancária. O sistema não une automaticamente uma despesa avulsa ao pagamento. Sem fatura correspondente ou com valor maior que o aberto, deixe a linha de fora. A importação de compras exige comprar e esta etapa exige também faturas. O cartão permite antecipar manualmente com permissão de pagar fatura.

- Antecipar debita a conta, reduz o aberto e libera o limite pelo valor pago. Mantém o restante na fatura, sem juros, crédito de ajuste ou rolagem.
- Quitar na importação exige valor igual ao aberto. A tela manual mantém os ajustes de quitação já existentes.
- Rolar saldo mantém o antigo comportamento de pagamento parcial que transfere o restante.
- A API exige o saldo esperado, reutiliza a proteção contra reenvios e permite estorno com a permissão existente.

## 9.3 — Reconstrução de parcelamentos

A leitura de CSV e OFX reconhece descrições terminadas em Parcela N/T. Exemplo fictício, uma cobrança de R$ 30 identificada como Parcela 2/4 permite incluir mais duas de R$ 30. Somente R$ 30 entram na fatura em revisão. O compromisso total é R$ 90, dos quais R$ 60 são futuros. A primeira parcela não é recriada. Uma última parcela não gera projeção.

1. Selecione a compra. A opção de incluir parcelas indica quantidade, valor unitário e último mês de fechamento.
2. Marque apenas as séries ainda não lançadas. A prévia mostra os fechamentos adicionais e o total que ocupará limite. O vencimento pode ser no mês seguinte, conforme o cartão.
3. A confirmação grava a série na mesma transação da compra, com numeração original, limite de 24 cobranças restantes incluindo a atual e número total de até 120. Se o valor restante superar o máximo da compra, importe só a linha atual. O saldo esperado valida a fatura atual. A reconstrução é interrompida se uma das faturas envolvidas tem pagamento ou rolagem.
4. Sem marcar a opção, registra-se apenas a cobrança atual. Importações anteriores não são convertidas retroativamente. Na releitura, título base, número da parcela e total permitem reconhecer cobranças previstas, mesmo que a data do extrato mude. Divergência de valor exige revisão manual.

As parcelas futuras repetem o valor da linha atual. Descontos, juros e diferenças de centavos podem alterar os valores reais. O importador não busca todas as compras futuras já existentes em outras faturas. Confira séries lançadas manualmente e saldos iniciais para não comprometer o limite em duplicidade.

### Validação e entrega

O contrato OpenAPI e os tipos web incluem o modo antecipacao. Publicar a API antes da interface. Não é necessário migrar documentos ou criar índices. Em ambiente local, iniciar Auth e Firestore do projeto demo-finance-board e executar node scripts/conferencia-local.mjs a partir de apps/api. A conferência inclui reenvio, saldo desatualizado, estorno e uma série fictícia iniciada na segunda parcela.

Na simulação privada, as descrições foram substituídas antes de gravar nos emuladores. Para testar o pagamento anterior, foi criada uma fatura hipotética com o mesmo valor. Isso não prova a destinação do pagamento. A diferença para o saldo OFX foi simulada como antecipação na fatura atual. Comparamos o limite utilizado, a conta debitada, a sequência até o primeiro mês sem parcelas e a releitura dos dois formatos. Os dados da simulação não integram os exemplos do projeto.

### Validação visual das fases 9.2 e 9.3

Navegador local em 360 × 800 e 1366 × 850, com Auth e Firestore emulados e dados fictícios. Sem rolagem horizontal nas telas conferidas. A prévia separou R$ 150 no mês de R$ 300 futuros. Uma compra em 2/5 gerou 3/5, 4/5 e 5/5. Outra em 3/3 não se repetiu. O fechamento após o fim da série mostrou zero.

No celular, a conciliação desabilitou a fatura anterior sem saldo e exigiu conta antes de antecipar R$ 40. O aberto passou a R$ 110 e o pagamento foi reconhecido na revisão. No desktop, nova antecipação manual de R$ 10 deixou R$ 100 em aberto e R$ 400 de limite utilizado incluindo as parcelas futuras. Validação em telas simuladas, sem aparelhos físicos ou testes unitários.

## 9.4 — Categorização assistida

A seleção de novos movimentos e compras mostra uma sugestão editável baseada em palavras reconhecidas e nas categorias disponíveis. Combustível usa Transporte e alimentação preparada usa Restaurante e delivery. Conciliar uma baixa preserva a categoria original. A opção de lembrar só grava escolhas manuais após sucesso. A chave local é um resumo SHA-256 do usuário, família, tipo e descrição normalizada sem o sufixo de parcela. O valor armazenado é o identificador da categoria. Esse resumo não garante anonimato contra tentativas de adivinhar nomes. Limpar os dados locais do site remove a memória. Sem serviço externo de IA.

## 9.5 — Recorrências

Ao expandir a análise da Caju, comparar a mesma descrição normalizada nos dois ciclos anteriores do cartão ou lançamentos da mesma conta por vencimento. Uma ocorrência em cada período indica possível recorrência. Excluir parcelas numeradas e pagamentos de cartão. A diferença positiva mostra reajuste. Várias cobranças iguais no arquivo pedem revisão. Agendar uma assinatura de cartão é uma ação separada, com permissões fixos e comprar e início futuro. Conferir a lista de assinaturas antes de criar. Em conta bancária, o atalho leva a Fixos.

## 9.6 — Histórico e reversão

Cada confirmação cria um lote por arquivo e seleção. O nome e o conteúdo de controle ficam cifrados na família. O histórico pagina 20 lotes com autor, data, quantidade e volume bruto, incluindo parcelas futuras. A consulta ocorre ao expandir. A exportação inclui resumos sem chaves de reenvio. Só o dono pode desfazer. Limites por confirmação de 100 movimentos ou 180 lançamentos incluindo parcelas para reservar espaço transacional. Arquivos maiores exigem várias confirmações.

Cada linha atualiza o lote na transação da própria operação. Se uma linha falhar, as concluídas permanecem no histórico. A reversão integral do lote verifica a quantidade e a versão de cada lançamento e baixa contra o comprovante de idempotência gravado na mesma transação. Bloquear se houver edição posterior, estorno prévio, conta encerrada, fatura paga ou rolada. Remover logicamente compras e lançamentos criados, lançar estornos bancários na data original e reabrir lançamentos conciliados. Assinaturas agendadas e pagamentos de faturas são ações separadas. Estorne primeiro o pagamento vinculado à fatura. Sem histórico retroativo.

## 9.7 — Leitura de extratos e faturas

O reconhecimento depende das colunas, não do nome do banco. Nubank foi conferido com CSV e OFX reais. Para Itaú, Inter, Santander, Bradesco, Banco do Brasil, Caixa e Mercado Pago a cobertura é por formato compatível. Ainda faltam amostras reais desses emissores para confirmar variantes, sinais e datas. Não atribuir a um banco específico um exemplo sintético.

O leitor procura títulos nas primeiras 15 linhas não vazias. Aceita ponto e vírgula, vírgula e tabulação, datas ISO ou dia/mês/ano com barra ou hífen, campos entre aspas, indicador D/C e colunas de entrada e saída separadas. Ignora descrições exatas de saldo inicial, anterior, final, atual ou do dia. Rejeita mapeamento ambíguo, débito e crédito simultâneos e valores com precisão incerta. Para converter um formato incompatível, mantenha Data, Descrição e Valor em reais com saídas negativas. Em faturas CSV, confirme o sinal das compras. OFX exige uma única conta ou cartão em BRL.

## 9.8 — Conferência na revisão

A seção expansível reúne avisos do mês ou fechamento selecionado sem abrir outro menu. Na conta, soma os movimentos selecionados ao saldo atual. No cartão, soma compras selecionadas ao aberto e compara com o inverso do saldo contábil OFX. Sem saldo informado, aceita referência manual em reais. Divergência é um aviso e não gera ajuste. Verificar se o saldo inclui outros períodos, antecipações ou créditos. Pagamentos sem correspondência na fatura atual podem pertencer à anterior. A conferência detalhada de pagamentos continua separada. Compras com numeração explícita inválida ou valor divergente da parcela prevista ficam fora da seleção.

### Simulações locais

Auth e Firestore no projeto fictício demo-finance-board. A conferência integrada em apps/api/scripts/conferencia-local.mjs inclui sete combinações sintéticas de CSV, quantidade divergente, reversão, tentativa de repetir a reversão e verificação do saldo. Nenhum arquivo real deve ser versionado. Para repetir a simulação Nubank, ler os arquivos apenas em memória, comparar por data, descrição e valor normalizado, substituir títulos por identificadores fictícios antes de gravar e usar nome de lote fictício.

CSV e OFX produziram as mesmas 29 compras, R$ 1.517,94 no ciclo e R$ 3.954,06 nas 13 parcelas futuras. O histórico contabilizou R$ 5.472,00 brutos. Na primeira simulação, só uma compra recebeu sugestão por palavra-chave. A diferença para o saldo devedor de R$ 1.310,94 foi simulada como antecipação de R$ 207,00. O outro pagamento, de R$ 613,44, foi simulado em fatura anterior fictícia. Essas alocações são hipóteses. Reimportar em ambos os formatos não ofereceu compras novas. Desfazer com pagamento ativo retornou 409. Após estorno, a reversão retornou 200 e zerou o aberto e o uso do cartão de simulação. Uma única fatura não comprova recorrências reais.

A reversão de baixa sobre lançamento pré-existente reabriu o original com zero pago e permitiu nova baixa após atualizar a revisão. Para 9.5, foram inseridas duas compras históricas fictícias no cartão emulado e um movimento anonimizado com aumento de R$ 1,00. A análise identificou o aumento e a repetição do movimento foi tratada como possível duplicidade. A verificação de tipos da API e do web e a compilação Vite passaram com aviso de pacote acima de 500 kB. Validação integrada sem testes unitários. A revisão visual está registrada abaixo.

### Revisão de categorias e validação visual de 9.4 a 9.8

Novas regras para transporte por aplicativo com descrição específica, alimentação, varejo e tarifas. Evitar inferir a finalidade a partir de um intermediário ou de um número isolado. Nova simulação com o mesmo par CSV e OFX e títulos substituídos na gravação local. A cobertura passou de 1 para 22 das 29 compras (75,9%). Sete permaneceram sem sugestão. A taxa mede sugestões disponíveis, sem confirmação humana de acerto.

Edge emulado em 390 × 844 e 1366 × 844 com API, Auth e Firestore locais e dados fictícios na interface. Conferidos seleção de categorias, leitura de CSV com colunas separadas, reajuste de R$ 5,90, duplicidade, parcela inválida, histórico, reversão de três compras e diferença de saldo. Correção manual para Mercado reapareceu no próximo extrato após ativar a memória. Ajustado o contador para incluir a divergência de saldo. Sem rolagem horizontal na página nos cenários conferidos. Nenhum arquivo pessoal incluído no repositório.

## Revisão de cadastro, disponibilidade e cartões

Primeiros passos consulta os registros da família por etapa. O Início mostra o saldo fora das reservas menos despesas e faturas pendentes até o fim do mês, inclusive atrasadas, assinaturas projetadas e aportes pendentes do mês. Não antecipa receitas. Exibe zero e a falta quando o cálculo é negativo. A previsão de fim de mês permanece separada. Não inclui compromissos com vencimento em meses futuros.

Em Metas, a referência permanente é seis vezes a soma das despesas fixas ativas e assinaturas não pausadas. Não cria uma obrigação automaticamente. Planejar aportes abre a criação com nome e valor sugeridos, sem prazo predefinido. O progresso usa a meta não encerrada chamada Reserva de emergência. Renomear essa meta desfaz a associação. A referência acompanha mudanças dos fixos sem modificar o plano de aportes escolhido.

Cartões soma limite, utilizado e disponível. O gráfico agrupa despesas por categoria e usa o total da fatura antes dos pagamentos. Créditos podem fazer os percentuais ultrapassarem 100%. Sem total positivo a base passa a ser o gasto bruto.

O navegador resume o FITID do OFX com o identificador da família antes de enviar à API. Novos lotes verificam essa referência no cartão e a identidade da compra dentro da transação, inclusive em fechamentos futuros com parcelas projetadas. Em registros antigos ou CSV, comparar descrição normalizada, data, valor e parcela quando disponível. Não há identificação inequívoca se os campos mudarem juntos. Compras legítimas idênticas no mesmo dia precisam de conferência. A verificação transacional acrescenta leituras, sobretudo para parcelamentos.

Validação local em 390 × 844 e 1366 × 850 com valores fictícios. Saldo de R$ 4.000, gasto mensal de R$ 1.000 e renda pendente de R$ 5.000 resultaram em R$ 3.000 livres e reserva recomendada de R$ 6.000. Dois cartões somaram R$ 10.000 de limite e R$ 9.900 livres. Fatura de R$ 100 dividida em 75% e 25%. A conferência integrada rejeitou reenvio com descrição alterada pelo identificador OFX e repetição sem identificador com variação de pontuação.
