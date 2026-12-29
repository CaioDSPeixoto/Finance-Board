# Primeiros passos · 1.8.5 a 1.8.9

## 1.8.5 · Saldos e vencimentos

O primeiro banco cadastrado fica como preferência por usuário e família neste navegador. A conta técnica Padrão continua disponível. Renda e despesa do mês exigem confirmar se já entraram no saldo durante o roteiro. Uma pendência passada só é incluída mediante escolha explícita.

Em metas, separarDoSaldo é opcional para manter compatibilidade. Com a opção ativa, a API exige também permissão de transferência, valida saldo e conta, grava a transferência, os efeitos, a meta e o histórico na mesma transação idempotente. Dinheiro de fora vira saldo inicial da reserva. Nenhum dado antigo é reclassificado automaticamente.

## 1.8.6 · Boas-vindas e rotina

O apelido é opcional e fica só na sessão do navegador. O espaço aceita início imediato ou no primeiro dia do próximo mês no fuso escolhido pelo navegador. O agendamento usa o acompanhamento da família, sem apagar histórico. As recorrências usam o mês escolhido. Há sugestões de nomes e categorias, total mensal na revisão de cada etapa e atalho para repetir o último cadastro. O aviso de sucesso ocupa espaço no fluxo.

## 1.8.7 · Limite e faturas

A diferença entre limite total e livre aparece antes da confirmação. Para quem pode comprar e editar o cartão, há opção de distribuir o compromisso por fechamento, importar ou continuar depois. A diferença não distribuída ainda não tem vencimento e não é uma despesa prevista. A importação retorna ao roteiro com o cartão escolhido.

Se o lote já estiver no limite usado, a API o vincula ao saldo anterior e mantém o limite livre. Parcelas projetadas também contam para esse limite. Selecione lotes separados para compras novas. O desfazer recompõe o saldo anterior na transação que remove os itens, com as mesmas verificações de alteração e pagamento.

## 1.8.8 · Revisão

O resumo usa os saldos atuais, receitas e despesas recorrentes ativas, assinaturas, crédito utilizado e contas de reserva. São indicadores distintos, não uma soma de renda futura com dinheiro em caixa. A revisão abre a tela de gestão correspondente, preservando suas permissões e as restrições de edição. O botão de retorno leva ao resumo atualizado. A etapa de metas reutiliza a reserva sem prazo e mostra o alvo de seis meses.

## 1.8.9 · Clareza e acessibilidade

Os passos gerais mostram o assunto e os formulários identificam a própria sequência. A confirmação de sucesso permanece no fluxo, sem cobrir campos. A Caju muda de expressão no registro e na conclusão. Dias vazios ficam em branco com orientação de intervalo. Mensagens de status, títulos e rótulos auxiliam a navegação por teclado e leitor de tela.

## Validação local

Edge em 390 × 844 e 1366 × 844, com tráfego do navegador restrito à origem local, Auth e Firestore emulados, dados fictícios. Sem testes unitários. Não houve validação em aparelho físico.

- Criar usuário por convite, criar Casa, cadastrar Banco Ana com R$ 2.450,50, salário de R$ 4.200 já recebido e aluguel de R$ 1.200 já pago. Primeiro recebimento e despesa no mês seguinte. Sem aluguel vencido no Início.
- Cartão com R$ 3.000 de limite e R$ 2.200 livres. Registrar R$ 800 em fatura sem reduzir novamente o limite. A primeira simulação encontrou o botão Continuar ausente ao esgotar o saldo anterior. Corrigido e repetido até o Início.
- Em outro cenário, importar CSV fictício de R$ 200 vinculado a R$ 800 já usados. R$ 600 sem vencimento após importar e R$ 800 após desfazer. Também validado pela API local com R$ 600 em duas parcelas. Limite livre constante em ambos os casos.
- Meta de R$ 2.400 com R$ 200 vindos da conta. Saldo livre em conta de R$ 2.250,50, reserva de R$ 200, patrimônio de R$ 2.450,50. Tentativa de separar R$ 2.600 recusada. Alvo sugerido de emergência de R$ 7.200. Nenhum estouro horizontal nas telas verificadas.
- Início agendado para janeiro de 2027. Duas despesas sucessivas de R$ 150 e R$ 50, meta com R$ 100 de fora, revisão de contas e retorno ao resumo. Validada a configuração futura, sem simular a virada do relógio.
- Contrato OpenAPI e tipos regenerados. Versão consolidada em 1.8.9 para uma única publicação futura. Nenhum índice novo ou migração de dados históricos.
