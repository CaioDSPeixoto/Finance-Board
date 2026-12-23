# Ideias e melhorias levantadas para a v2

Este é o banco de ideias que veio da análise da v1. Nem tudo entra na v2. A coluna **Destino** diz o que foi decidido: **v2.x** (entra na fase indicada), **Depois** (fica para uma versão futura) ou **Fora** (descartado por enquanto). O escopo vigente está em `../produto.md`, e a decisão de cada item em `../decisoes.md`.

## 1. Princípios de modelo

1. Dinheiro em centavos inteiros.
2. Dois olhares sobre o mesmo dado: **competência** (o que gastei no mês) e **caixa** (o que saiu da conta no mês). Todo relatório diz qual usa.
3. Contas existem. Sem conta, o saldo é só a soma de pagamentos e nunca bate com o banco.
4. Pagamento é registro. O saldo em aberto é derivado.
5. Recorrência gera lançamentos futuros dentro de uma janela, e a projeção usa a mesma fonte.
6. Transferência não é receita nem despesa (pagamento de fatura, aporte e movimento entre contas).
7. Regra externa (taxas, tabelas de imposto, prazos legais) é parâmetro versionado, nunca fixa em código.

## 2. Cartão de crédito (refeito)

**O que faltava na v1:** fatura como objeto, pagamento de fatura, limite comprometido por parcelas futuras, data da compra separada do vencimento, débito ligado a uma conta e pagamento parcial com rotativo.

| Ideia | Destino |
|---|---|
| Cartão com limite, fechamento, vencimento e conta de pagamento padrão | v2.1 |
| Fatura com status derivado (aberta, fechada, paga, parcial, vencida) | v2.1 |
| Compra cai na fatura pelo dia de fechamento, com possibilidade de forçar a fatura | v2.1 |
| Parcelamento no cartão, uma parcela por fatura | v2.1 |
| Pagamento de fatura como transferência, sem gerar despesa nova | v2.1 |
| Estorno e crédito dentro da fatura | v2.1 |
| Limite comprometido = faturas não pagas mais parcelas futuras, podendo ficar negativo | v2.1 |
| Melhor dia de compra (dia seguinte ao fechamento) | v2.1 |
| Alertas de fechamento, vencimento, fatura alta e limite estourado | v2.1 |
| Pagamento parcial da fatura gerando dívida com taxa informada | v2.1 |
| Parcelar a fatura como dívida | v2.1 |
| Comparativo entre cartões | v2.1 |
| Cartão compartilhado com titular e adicional | Depois |
| Cashback e pontos | Depois |
| Importação de fatura (CSV ou OFX) | Depois |
| Detecção de assinaturas no cartão | Depois |

## 3. Planejamento e previsão

Fontes que a previsão deve juntar, cada uma ligável e desligável: lançamentos registrados, recorrências, parcelas futuras (inclusive cartão), faturas abertas, parcelas de dívidas e acordos, aportes planejados, estimativa de gastos variáveis (média ou mediana dos últimos 3 meses) e eventos sazonais (IPVA, IPTU, 13º, férias, matrícula, seguro anual).

| Ideia | Destino |
|---|---|
| Saldo projetado **por dia** | v2.2 |
| Primeiro dia previsto no vermelho e quanto falta | v2.2 |
| Mês mais apertado e margem de segurança | v2.2 |
| Estimativa de gastos variáveis por categoria | v2.2 |
| Eventos sazonais e obrigações anuais (lembretes) | v2.2 (4.12 do produto) |
| Cenários base, pessimista e otimista | Depois |
| Simulador "e se" (comprar parcelado, antecipar dívida, mudar renda, nova assinatura) | v2.2 (simulador de compra) e Depois (o restante) |
| Projeção contra realizado, mês a mês | Depois |
| Horizonte configurável (3, 6, 12, 24 meses) | Depois |

## 4. Plano de saída do endividamento

Meta: dizer quanto pagar, em quê, em que ordem e quando termina, com números explicáveis.

**Dados por dívida:** credor, tipo, saldo e valor original, taxa mensal e CET, multa e juros de mora, dias em atraso, se está negativada e desde quando, valor da parcela, parcelas restantes, garantia, consequência do não pagamento, desconto à vista oferecido e prazo da oferta.

**Capacidade de pagamento** = renda líquida mensal menos despesas essenciais menos parcelas mínimas. Por isso as categorias têm a marca "essencial".

**Estratégias comparadas lado a lado:**

| Estratégia | Lógica | Risco |
|---|---|---|
| Avalanche | maior taxa primeiro | demora a sentir progresso |
| Bola de neve | menor saldo primeiro | paga mais juros |
| Negativadas primeiro | tira o nome do cadastro de inadimplentes antes | pode não ser a mais barata |
| Críticas primeiro | dívida com garantia ou corte de serviço antes | pode ser a mais cara |
| Híbrida | essenciais e garantidas, depois negativadas por custo, depois avalanche | mais difícil de explicar |

Cada estratégia mostra data de quitação, total pago, juros, economia contra pagar só o mínimo e o cronograma mês a mês. O valor liberado de uma dívida quitada soma ao pagamento da seguinte.

| Ideia | Destino |
|---|---|
| Ordem de pagamento e plano de dívidas | v2.2 |
| Taxa e CET informados por dívida | v2.1 e v2.2 |
| Capacidade de pagamento com categorias essenciais | v2.2 |
| Custo real mensal de manter cada dívida | v2.2 |
| Reserva mínima durante o plano | v2.2 |
| Acordo registrado (nova dívida, antiga marcada como renegociada, histórico preservado) | v2.2 |
| Linha do tempo da dívida | v2.2 |
| Comparar negociação à vista e parcelada | Depois |
| Simulador de portabilidade e consolidação | Depois |
| Checklist de negociação por dívida | Depois |
| Prazos legais informativos sobre negativação (exige revisão jurídica) | Depois |
| Marcos de progresso (primeira dívida quitada, saída da negativação) | Depois |
| Consulta de score ou CPF em bureau | Fora |

## 5. Saúde financeira

Painel simples e explicável, com a fórmula visível e sem "nota" opaca: comprometimento da renda com dívidas, taxa de poupança, reserva de emergência em meses de despesa essencial, endividamento sobre a renda anual e tendência de 6 meses. **Destino: v2.2.**

## 6. Outras ferramentas

| Ferramenta | Ideia principal | Destino |
|---|---|---|
| Contas e transferências | Saldo por conta, conciliação com o banco, patrimônio líquido | v2.0 (conta mínima), conciliação depois |
| Recorrências | Frequências, dia útil, valor variável, reajuste anual, editar a partir de uma data, pausar, encerrar | v2.0 (mensal básica), o resto depois |
| Orçamento | Limite por categoria e mês, copiar do mês anterior, modelos 50/30/20, alerta em 80% e 100% | Depois |
| Importação e exportação | CSV, OFX, XLSX, PDF, detecção de duplicidade | Depois |
| Open Finance | Conexão automática com bancos | Fora (custo e LGPD) |
| Lembretes e calendário | Agenda de vencimentos, e-mail, push, resumo semanal | v2.2 (lembretes de obrigações), canais externos depois |
| Metas | Ligadas a conta ou investimento, aporte como movimentação, data prevista, quanto guardar por mês | v2.3 |
| Despesas compartilhadas | Divisão entre membros e saldo de quem deve a quem | Fora |
| Relatórios | Fluxo anual, comparativos, por categoria, tag, cartão, conta e membro, demonstrativo em PDF | Depois |
| Simuladores avulsos | Juros compostos, Price e SAC, à vista contra parcelado, independência financeira, aluguel contra compra | Fora (o simulador de compra com cartão entra na v2.2) |
| Imposto de renda | Tag dedutível, anexos, resumo anual (sem calcular nem transmitir) | Fora |
| Categorias avançadas | Subcategorias, cor, regras automáticas, mesclar | Depois (o campo essencial entra na v2.0) |
| Anexos | Comprovante, nota, boleto | Fora |
| Papéis | Dono, editor e leitor | v2.0 |
| Conta e privacidade | Exportar meus dados, excluir minha conta, modo privacidade, backup por família | Depois |
| Multimoeda | | Fora |

## 7. Investimentos

Controle patrimonial pessoal. **Não é recomendação de investimento**, e a tela mostra esse aviso.

**Fase 1, manual, sem integração externa (v2.3):**
- Ativo com nome, classe, instituição, conta vinculada e data de início.
- Classes: renda fixa (CDB, LCI, LCA, Tesouro, debêntures), poupança, renda variável (ações, FIIs, ETFs, BDRs), previdência, cripto e outros.
- Movimentações: aporte, resgate, rendimento ou valorização informada, dividendos, taxas e imposto retido.
- Valor atual informado pelo usuário, com data. O sistema guarda a série histórica.
- Rentabilidade simples, alocação por classe e instituição, evolução do patrimônio, reserva de emergência (quanto é líquido e quantos meses de despesa essencial cobre), aporte planejado entrando na previsão como transferência.

**Fase 2, estimativa de renda fixa (Depois):** indexadores (prefixado, % do CDI, IPCA mais taxa), rendimento bruto e líquido, IR regressivo e isenções com **tabela de alíquotas configurável e versionada**, vencimentos próximos e comparador de produtos.

**Fase 3, renda variável e dados externos (Depois):** operações de compra e venda, preço médio, lucro realizado e não realizado, proventos, cotações por integração e importação de nota de corretagem.

**Fora do escopo:** execução de ordens, recomendação, integração com corretoras, tributação automática de cripto, apuração de IR de renda variável.

**Pontos de atenção:** marcar o que é estimativa e o que é dado confirmado, mostrar "atualizado há N dias" quando o valor é manual, e dizer que a nota da corretora ou o informe do banco prevalece sobre a estimativa.

## 8. Perguntas da análise e como foram respondidas

| # | Pergunta | Resposta |
|---|---|---|
| 1 | Banco e login | Firebase (Firestore e Auth), só pelo back-end |
| 2 | Migração dos dados da v1 | Cancelada, a v2 começa do zero |
| 3 | Cartão do board ou pessoal | **Em aberto.** Recomendação da análise: pertence à família, com titular. Decidir antes da v2.1 |
| 4 | Essencial ou não, e reserva mínima | Categorias marcadas como essenciais, reserva mínima no plano (v2.2) |
| 5 | Competência e caixa | A v2 guarda as duas datas (competência e vencimento). Quais telas mostram os dois olhares fica **em aberto** |
| 6 | Investimentos | Só a fase 1, manual |
| 7 | Open Finance | Fora, sem integração |
| 8 | Quem usa | Hoje só o autor. A v2 tem família e papéis (dono, editor, leitor) para convidar outras pessoas |
| 9 | Idiomas | **Em aberto.** A v2.0 está só em pt-BR |
| 10 | Tempo real | Consulta periódica da versão da família (20 segundos), sem WebSocket |
| 11 | Notificações | **Em aberto.** A v2.0 não envia notificações. Canais externos (e-mail, push, WhatsApp) ficam fora do escopo atual |
| 12 | Textos legais | **Em aberto.** Se entrarem, serão informativos, sem prometer resultado, e precisam de revisão jurídica |
