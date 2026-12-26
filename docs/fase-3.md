# Fase 3 — Caju e Finance Board

## Levantamento consolidado

| Área | Entrega e decisão |
|---|---|
| Identidade | Finance Board mantém o nome. Caju, menta e azul-petróleo unificam login, navegação, temas e PWA. [Manual e nove poses](caju/README.md). |
| Orientação | Guia opcional no Início e Menu. No cartão da Caju, Entender esta tela alterna a dica com a explicação local. Voltar à dica preserva a posição. |
| Personalidade | Sem alerta prioritário, a saudação usa o horário da família e a dica geral varia pelo dia informado no resumo. Uma conta padrão zerada sem movimento mensal sugere conferir contas se houver permissão. Isso é uma heurística de começo de uso. |
| Rotina | Início prioriza pendências. Planejamento revisa caixa, tetos e variações. Cartões acompanha limite. Metas exibe frequência e progresso. Detalhes abaixo. |
| Lançar | A prévia de parcelas explica o limite ao abrir os detalhes. Os dados essenciais permanecem visíveis sem a Caju. |
| Reações | O aviso existente recebe recibo em registros, selo em transferência e pagamento de fatura, muda em aporte. A confirmação depende do sucesso da operação. Erros ficam sem ilustração. |
| Controle | Configurações → Quando a Caju aparece. O padrão inclui dicas e reações. Só dicas sobre meus dados recolhe dicas gerais. Somente quando eu pedir inicia os cartões fechados. Os dois últimos suprimem as reações automáticas. |
| Dados | A preferência caju-frequencia é local ao navegador. Mudá-la limpa as preferências de recolhimento anteriores. As reações não gravam saldos ou eventos e não fazem consultas adicionais. |
| Acessibilidade | Botões nativos, região de anúncio para a dica, texto junto da expressão e animações opcionais. O modo privado suprime reações financeiras e conquistas. |

### Conferência desta entrega

Prévia local com componentes reais e dados fictícios em coluna de até 360 px. Conferidos no navegador o acionamento com Enter, retorno à dica, alternância entre duas mensagens, persistência do modo manual após recarregar e recorte das quatro novas expressões. A prévia não cobre todas as rotas integradas.

Antes de encerrar a homologação, conferir navegação do planejamento, estorno e mudança de mês nas conquistas, reações e Desfazer com emuladores, leitor de tela, contraste nos temas e instalação em aparelhos físicos. A publicação não faz parte desta validação. Os critérios de usabilidade estão em [Experiência de uso](experiencia-de-uso.md#mascote-e-identidade-visual).

## Primeira versão

Caju é uma capivara de pelagem caramelo com um broto de duas folhas e um lenço verde. O broto representa o crescimento gradual das reservas. A marca mantém o nome Finance Board. A paleta padrão combina fundo azul-petróleo, texto claro e destaque menta. O tema claro usa verde mais escuro nos botões. As outras cores de destaque permanecem disponíveis em Configurações.

Os PNGs ficam em apps/web/public. O navegador usa 64 px, a interface usa 64 e 192 px e o aplicativo instalável usa 192 e 512 px. O login tem uma animação curta que respeita a preferência de redução de movimento.

## Como as dicas funcionam

A Caju acompanha as páginas da família e o usuário pode recolher as dicas neste dispositivo. A tela inicial prioriza privacidade, contas vencidas, previsão negativa, vencimentos próximos e progresso da reserva, nessa ordem. Os cálculos usam o resumo já carregado. Nas demais páginas, a mensagem explica uma função da tela. A preferência de recolhimento fica no navegador, sem valores financeiros ou identificação da família. Não há chamadas a modelos externos.

Os textos ficam em apps/web/src/textos/pt-BR.ts e a seleção de dicas em apps/web/src/componentes/Caju.tsx. Mantenha a linguagem acolhedora e breve. Mostre o próximo passo sem julgar o usuário ou prometer resultados.

## Validação visual

Foram usadas contas fictícias em emuladores locais com Edge em janelas de 360, 390 e 1280 pixels. Foram inspecionadas as telas de início, notificações, lançamento, planejamento, extrato, histórico, fatura, metas, menu, família, configurações e login. O botão Lançar passou para o cabeçalho móvel e o painel de notificações foi alinhado ao sino no computador. Ainda falta verificar a instalação em aparelhos físicos.

A cor menta é um novo valor no contrato. Atualize interface e API na mesma janela de publicação e verifique a atualização do PWA em clientes antigos. Os ícones instalados podem exigir nova instalação para refletir a mudança.

## Expressões e guia

A ilustração caju-expressoes.png reúne quatro poses. A Caju comemora quando uma meta chega ao alvo ou a reserva do mês é cumprida. Ela segura uma moeda com a reserva parcial ou uma meta ativa a partir de 80%. Ela pensa ao analisar pagamentos próximos e saldo projetado negativo. A expressão de atenção acompanha contas vencidas e cartões com uso de pelo menos 80% do limite. Esse percentual acompanha a barra de limite do cartão e é independente dos tetos mensais configuráveis.

No modo privado, a Caju evita pistas sobre a situação financeira. As dicas usam apenas dados já carregados nas páginas. Os atalhos de planejamento, vencimentos, metas e cartão levam ao conteúdo correspondente. Abrir o planejamento pelo atalho faz a mesma consulta sob demanda da abertura manual.

No Início, o convite Conhecer o app abre o passeio pelas páginas. Concluir, pular ou pressionar Escape dispensa o convite para o usuário naquele navegador. O Menu mantém o Guia da Caju acessível. A animação de comemoração respeita as opções de redução de movimento.

A validação no Edge usou emuladores locais e respostas fictícias do navegador para simular atrasos, previsão negativa, meta alcançada e limite comprometido.

## Manutenção da identidade

Comece pelo [manual da Caju](caju/README.md) e pelos [pedidos de criação](caju/prompts.md). Os originais ficam em docs/caju/originais. Gere derivados em apps/web/public com transparência e reamostragem bicúbica de alta qualidade. A prancha publicada tem 512 × 512 px, com quatro células de 256 px. Preserve a ordem das expressões para manter a posição do fundo CSS em 200%.

| Local | Responsabilidade |
|---|---|
| apps/web/index.html e vite.config.ts | Ícone do navegador, instalação e manifesto |
| apps/web/src/componentes/MarcaDoApp.tsx, Layout.tsx e Caju.tsx | Marca, presença nas telas e controle de recolhimento |
| ExpressaoDaCaju.tsx e GuiaDaCaju.tsx | Recorte da expressão e apresentação em quatro passos |
| apps/web/src/paginas/Inicio.tsx, Cartoes.tsx, Cartao.tsx, Metas.tsx e Menu.tsx | Regras de contexto, atalhos e acesso ao guia |
| apps/web/src/tema/temas.ts e cores.ts, apps/api/src/dominio/tipos.ts | Paleta e contrato da preferência. Menta é o padrão e escolhas explícitas continuam válidas |
| apps/web/src/estilos.css | Saudação de 550 ms e comemoração de 600 ms com redução de movimento |

No Início, a prioridade é privacidade, atraso, projeção negativa, vencimento nos próximos sete dias, reserva mensal cumprida, reserva parcial e planejamento. O roteiro atualizado está descrito em Passeio pelas páginas.

O controle de repetição usa memória da aba, por família e rota. **caju-guia-v2-<uid>** registra a dispensa por usuário no navegador. Ao alterar substancialmente o guia, decida se o novo conteúdo justifica outro convite antes de mudar a versão da chave.

As primeiras regras de diagnóstico e conquistas estão documentadas abaixo. Ao acrescentar uma dica, defina a prioridade, a ação disponível e a versão neutra para privacidade. Confira a leitura em celular, tema claro, tema escuro e com movimento reduzido.

## Revisão da Caju no planejamento

No Início e em Metas, as dicas aplicáveis ficam disponíveis em sequência. Outra dica avança manualmente e volta à primeira ao fim. O contador só aparece quando há várias mensagens. A ordem inicial prioriza alertas no Início. Ao mudar o conjunto de mensagens, a leitura recomeça pela primeira. Não há troca automática.

Ao abrir Planejamento, a Caju usa o plano já carregado. A ordem de revisão é a seguinte.

1. Primeiro mês com saldo projetado negativo e valor da falta.
2. Falta de caixa antes dos recebimentos quando a projeção atual termina sem déficit.
3. Teto de crédito na faixa de alerta configurada.
4. Despesas iguais ou superiores às entradas positivas do mês, comparadas em centavos antes de arredondar percentuais.
5. Soma apenas dos aumentos de despesas fixas comparáveis.
6. Aumento das despesas incluindo faturas, quando o mês anterior tem despesas registradas.

Sem esses sinais, a Caju convida a revisar o mês seguinte. Abrir mês e Ver tetos expandem o detalhe correspondente. Abrir os tetos pode carregar cartões como na abertura manual. No modo privado, o cartão de revisão desaparece e a mensagem do Início fica neutra. Nenhuma dica altera dados financeiros.

A renderização estática com dados fictícios confirmou a prioridade de atraso, o déficit formatado, a contagem de mensagens e a ocultação. Falta conferir a interação no navegador com teclado e toque, inclusive a volta à primeira dica, o foco no detalhe aberto e a disposição em telas estreitas.

## Conquistas da família

Em Menu → Metas, Ver conquistas abre o painel mensal. Selecione um dos quatro meses para ver os valores por meta e o total. Uma marca indica pelo menos um pagamento positivo em lançamento de meta com vencimento naquele mês. Duas metas no mesmo mês contam uma vez para a frequência. Meses sem aporte podem ficar entre os marcados. O período segue o fuso da família.

A API aproveita os lançamentos já lidos para calcular a folga. O campo Meta.aportesPorVencimento traz o mês atual e os três anteriores, em ordem cronológica. Pagamentos parciais contam e estornos alteram o resultado. A data efetiva do depósito pode diferir do vencimento. O saldo inicial e os resgates afetam o progresso atual, mas ficam fora da soma de aportes. O painel inclui aportes históricos de metas encerradas.

A Caju prioriza objetivos alcançados, depois frequência e próximos marcos de metas ativas. O progresso usa o saldo atual e os patamares de 25%, 50%, 80% e 100%. O valor necessário é arredondado para cima em centavos. A celebração reflete o estado atual e pode reaparecer ao voltar à tela. Não são gravados troféus permanentes ou informações financeiras no navegador. O modo privado remove o painel e as dicas de conquistas.

Publicar a API antes da interface. Sem o novo campo, a interface omite o painel. A renderização estática com dados fictícios cobriu meses alternados, virada de ano, arredondamento, meta atingida e privacidade. Falta conferir a navegação interativa em navegador e a integração com dados de emulador.

## Passeio pelas páginas

O guia abre pelo Menu ou pelo convite no Início. A navegação usa as páginas reais e as consultas normais de cada tela. A Caju destaca privacidade, saldo, Lançar, mês dos lançamentos, cartões, atalhos de contas e metas e planejamento. A etapa de lançamento depende da permissão. O diálogo impede ações acidentais sobre os controles destacados. Voltar e Próximo mudam de etapa. Pular, Escape ou Concluir retornam à origem. O convite tem versão própria por usuário.

A opção antiga de destaque azul passa a se chamar Caramelo. O tema Escuro azulado passa a Petróleo. Os identificadores azul e escuroAzulado continuam no contrato para as preferências já salvas. Nunito Latin variável foi obtida de @fontsource-variable/nunito 6.0.0 e incluída no cache da PWA.

Validação local com API simulada e a preferência azul anterior. Percurso completo no computador, conferência do saldo e Lançar em 360 × 720, retorno de etapa, saída antecipada e reabertura da dica pela lâmpada. O nome Finance Board continua em uso até a escolha da marca.

## Cabeçalho, planejamento e cartão

A [consolidação de 1.2 a 3.3](consolidacao-1-2-a-3-3.md) detalha o guia, as assinaturas e a exportação atualizados.

Esta revisão substitui a dica fixa e a preferência de recolhimento do planejamento. No celular a Caju fica à esquerda da família. No computador o nome permanece somente na lateral. O balão fecha após oito segundos, com pausa ao receber foco ou ponteiro. Manter na tela vale para a dica atual. O sino continua no canto direito. Os três indicadores do Início ficam agrupados no celular.

Planejar abre uma página de 12 meses pela navegação principal. Menu → Cartões → selecionar cartão → Compras, parcelas e assinaturas permite cadastrar compras e consultar vencimentos. Para um parcelamento em andamento, informe o total ainda devido, as parcelas pagas e as restantes (até 24 restantes e 120 no total). Escolha o mês do próximo fechamento. Marque a inclusão no limite anterior somente se esse saldo já entrou no cadastro do cartão. Isso exige permissão de edição do cartão. A distribuição divide o saldo em parcelas iguais, com os centavos extras nas primeiras.

Para uma assinatura, são necessárias as permissões de compra e de criação de fixos. A projeção considera o fechamento e o vencimento. O dia original é preservado após meses curtos. A partir da data prevista, confirme a cobrança no cartão para gerar a compra e avançar um mês. Só a confirmação compromete limite. Encerrar a previsão exige edição de fixos e não cancela o contrato com o fornecedor.

O JSON de exportação v3 inclui as coleções financeiras, o histórico de alterações financeiras disponível, compras agrupadas, índices mensais, assinaturas e o mesmo planejamento da tela. O índice não substitui os registros. As projeções cobrem 12 meses e os lançamentos cadastrados não têm esse corte. Nenhuma parcela anterior ao cadastro é inventada. São exigidas senha e permissão de exportação. O arquivo é legível e deve ser guardado com cuidado. Usuários, convites, membros e chaves ficam de fora.

Validação manual com Auth e Firestore locais em projeto demo. Família Casa Caju, despesa Feira de R$ 20, notificações e lançamentos legíveis. Compra de R$ 300 restantes em três parcelas de cinco e assinatura de R$ 25. Após a confirmação, o limite usado foi R$ 325 e a previsão de janeiro permaneceu em R$ 125. Exportação HTTP 200. Conferidos cabeçalho, balão, navegação e detalhe do cartão no navegador local. Produção não verificada nesta revisão.
