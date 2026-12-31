# Evolução 1.9.7 a 1.9.9

## 1.9.7 · Objetivos

Metas aceita prazoMes nulo na criação e na edição. Sem prazo, o registro mensal aceita aportes livres e não compromete o saldo antecipadamente. A reserva mantém a referência de 10% e o alvo configurável. Alternar entre modalidades recalcula o compromisso do mês sem apagar aportes. A API deve ser atualizada antes da interface.

Em Metas, Simular um objetivo compara viagem, carro, imóvel, objetivo personalizado e o restante de metas livres, inclusive reserva. Metas datadas já estão na projeção e não são cobradas outra vez. A faixa de 12 meses usa o menor saldo previsto a partir de cada mês e não resgata dinheiro de outras metas. Valor mensal arredondado para cima. O total financiado é informado pelo usuário e dividido com centavos residuais nas primeiras parcelas. A primeira janela para uma despesa recorrente só é garantida dentro do horizonte calculado. Não calcula juros contratuais ou ordem dos débitos dentro do dia. Sem gravações na simulação.

Emuladores locais, 31/12/2026. Meta Praia sem prazo com aporte de R$ 100. Início e Planejar indicaram R$ 1.250,50 livres. Em 390 × 844 e 1366 × 844 conferimos o formulário e uma viagem de R$ 3.000 em seis meses, com alternativa financiada de R$ 3.300.

## 1.9.8 · Mobile e Android

A interface web e o APK que abre a aplicação compartilham a atualização. Configurações aponta para a release oficial quando é necessário reinstalar o pacote. O service worker oferece ações de abrir e planejar onde o navegador suporta botões, sem enviar valores. Não há ação de pagamento fora da sessão.

A verificação opcional de tela usa WebAuthn de plataforma com verificação do usuário exigida e identificador da credencial por conta neste navegador. O sistema pode aceitar PIN ou biometria. Protege a interface quando aberta e após um minuto em segundo plano. É uma barreira de privacidade local, não autenticação perante o servidor. Não protege contra manipulação do armazenamento do navegador. Sair pelo bloqueio encerra a sessão e remove a preferência. O login continua exigindo as credenciais normais.

Sem conexão é possível consultar o último resumo da família selecionada enquanto ele existir em memória nesta sessão. Valores ocultos são respeitados. Não há persistência financeira em disco, abertura offline com nova sessão nem fila de gravação. O cache de arquivos estáticos da PWA não inclui a API. Divisão por rota, intervalo de atualização mais longo com economia de dados, alvos de toque maiores e transições com redução de movimento. Sem estimativa de autonomia de bateria.

Em 390 × 844 e 1366 × 844, Edge local com autenticador virtual CTAP2 interno, conferidos ativação, bloqueio manual, reabertura bloqueada, desbloqueio e resumo sem rede. Reconexão removeu o aviso. Sem sensor físico, provedor push externo ou publicação.

## 1.9.9 · Revisão e manutenção

### Matriz de revisão local

| Perspectiva simulada | Caminho observado | Resultado |
| --- | --- | --- |
| Primeiro acesso | Novidades, menu, busca, meta flexível | A busca por cart localiza cartões. A opção sem prazo retira a data. |
| Pessoa com menor familiaridade digital | Criar e guardar sem compromisso | O texto de aporte livre distingue guardar agora da meta mensal. O saldo inicial não é alterado ao simular. |
| Uso em tela pequena | Metas, Cartões, Planejar, Configurações em 320 × 720 | Sem excesso horizontal nos recortes. Revisão visual principal em 390 × 844 e 1366 × 844. |
| Uso de vários cartões | Fechamentos diferentes, teto, importação | Dois cartões, R$ 6.000 de limite, R$ 1.200 utilizados e R$ 4.800 disponíveis. Importadas duas compras de R$ 45,80 ao todo e revertidas pelo histórico na compilação local. |
| Colaborador com leitura | Convite, liberação pelo membro, permissões | Antes da liberação o resumo retornou 403. Após liberação, leitura 200, criação de meta e exportação 403. Sino vazio com avisos desativados. |
| Famílias diferentes | Conta convidada criou sua própria família | A outra conta não recebeu o resumo da família privada (404). |
| Responsável financeiro | Exportação JSON com confirmação de senha no emulador | Duas compras agrupadas, uma meta e 12 meses. Todos os saldos mensais conferiram com o plano. Sem marcador cf1. na amostra. |

São cenários simulados, sem pesquisa com usuários reais. Em Lançamentos a combinação de Gasto e Aluguel trouxe uma ocorrência e Limpar filtros restaurou o seletor. Alterar Praia de livre para maio/2027 preservou R$ 100 guardados, projetou R$ 500 no mês e reservou somente os R$ 400 faltantes. Voltar ao prazo nulo restituiu o livre de R$ 1.250,50, sem perder o aporte.

### Arquitetura e limites

- API com sessão em cookies HttpOnly, verificação de origem e papel familiar. Exportação exige senha, permissão e verificação final da versão e do vínculo. Revisão funcional, sem auditoria independente de segurança.
- Dados das simulações vêm do mesmo plano em cache por família, sem novo endpoint ou índice. Atualização da versão em segundo plano permanece desativada. Nenhum acesso à cota de produção foi necessário.
- Teto do cartão separado do Planejar. Módulos de terceiros em pacote compartilhado e rotas secundárias sob demanda. O maior JS local passou de 566.721 para 307.177 bytes sem compressão. Essa métrica não é o tempo de abertura nem a transferência total. Versões das 13 dependências diretas web e 9 da API coincidem com os respectivos lockfiles. Sem consulta externa a bases de vulnerabilidades.
- Em caso de falha do autenticador, use Sair e remover bloqueio local com conexão e entre novamente pela autenticação normal. A recuperação de conta continua separada. O JSON é para consulta e análise, não é uma restauração automática do banco. Para reversão de uma importação, o dono deve consultar o histórico antes de alterar as faturas.
- Para implantar, publicar a API compatível com prazo nulo primeiro. Não voltar a um servidor anterior sem conferir as metas sem prazo. Nenhum segredo novo ou migração de dados antigos. Build local TypeScript, Vite, contrato e verificação de versão concluídos sem testes unitários.

### Android local

O SDK de testes tinha ferramentas ausentes. Montada cópia temporária de Build Tools 35 a partir do ZIP local verificado pelo checksum do catálogo já armazenado. Gradle assembleDebug offline concluído. O apksigner aprovou a assinatura de depuração com avisos sobre entradas META-INF. Emulador Caju64 Android 11, sessão temporária sem persistência. O sistema ficou sem resposta na instalação por streaming. Após restabelecer os serviços, a instalação local com substituição atualizou br.com.financeboard.caju.local de 1.8.4 para 1.9.9 (1009009) sem desinstalar. O Android iniciou Entrada e repassou http://localhost:5173/ ao WebView de contingência. A instalação de produção, a assinatura de distribuição, a entrega de push real e o reconhecimento biométrico físico não foram exercitados.

No WebView de contingência 83 do Android 11 a tela de entrada perdeu estilos por falta de suporte às camadas CSS. Incluída alternativa específica para o login e orientação para atualizar o navegador. Nova captura com a compilação local confirmou campos alinhados e botões legíveis. O restante dos fluxos autenticados foi validado no Edge emulado, não no WebView 83. O Android em software teve travamentos do System UI durante a inicialização. Não usar como referência de desempenho.

### Lançamentos e humor da Caju

Em Lançamentos, o total filtrado soma despesas abertas, faturas abertas (sem somar compras novamente) e o restante dos aportes previstos. O seletor Metas isola os aportes. Não mostrar opcionais atua nos valores pendentes, mantém o histórico pago e guarda a preferência por usuário e família no navegador. A visão não altera o planejamento, o patrimônio ou os relatórios. Aportes continuam sendo transferências para contas de reserva.

No mês atual, a reserva sem prazo usa o menor valor entre o que falta para o alvo e o restante da sugestão de 10% da renda na categoria Salário. Sem sugestão, exibe valor livre fora da soma. Metas livres sem valor não geram dívida nem atraso. Para guardar, confirme o valor. Alterações no campo ainda não confirmadas não alteram a soma. As metas datadas usam o registro existente, inclusive em meses anteriores. Valores pagos seguem no histórico.

Em 31/12, teste com aluguel de R$ 1.100, meta de R$ 500 e reserva sugerida de R$ 400. Total R$ 2.000, ou R$ 1.100 sem opcionais. Confirmação de R$ 150 na reserva reduziu o total a R$ 1.850. A preferência persistiu ao recarregar.

As mensagens de datas especiais e lembretes comuns usam frases financeiras locais, sem dados privados na tela bloqueada. Em dias comuns há no máximo uma frase no primeiro aviso de vencimento, sem novo alerta. Atrasos suprimem a piada cotidiana. A saudação especial substitui a frase comum. Não há notificação adicional nem consumo de IA.
