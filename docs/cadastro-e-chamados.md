# Cadastro, visão geral e atendimento

## Famílias e primeiros passos

A escolha da família ativa fica em memória durante a navegação. Ao carregar ou recarregar o aplicativo com várias famílias, a pessoa seleciona a família antes de acessar o painel. A restauração por cache de navegação também limpa a seleção. Uma família única continua abrindo diretamente. Alternar de aba com a página ainda aberta preserva formulários. O seletor oferece saída da conta e permite voltar de uma família com acesso pendente.

Em Primeiros passos, as ações respeitam as permissões das telas originais. Contas comuns exigem um destino para saldo e vínculos. A conta padrão não pode ser apagada. A exclusão de renda e despesa fixa retira lançamentos em aberto conforme a regra de Fixos. Encerrar uma meta remove a meta da lista de configuração e preserva os valores reservados. A remoção de cartões usa a mesma conferência e senha da gestão de cartões. Nas etapas de fatura e parcelas, abra o cartão para revisar cada compra.

## Início, cartões e exportação

O gráfico mensal do Início reutiliza a análise por vencimento e o cache da família. As despesas de cartão entram por parcela. Desconta-se a parte paga no crédito do gasto original. Pagamentos de fatura, transferências, aportes e saldo rolado não são novas despesas. Créditos reduzem a categoria e um saldo líquido negativo aparece separado da base percentual. Os quatro maiores valores ficam visíveis e o restante pode ser expandido. Oculte valores para esconder o gráfico.

No cartão, os antigos painéis de conferência manual e distribuição de saldo foram retirados. A revisão de arquivo continua em Importar. Para compras antigas, use Parcelamento em andamento e marque se o valor já fazia parte do limite utilizado. A consulta de conferências antigas na exportação foi preservada.

Menu → Extras opcionais → Exportar dados abre uma página própria. Continua exigindo permissão e senha. O prompt inclui reconciliação, limite de gasto diário, riscos de caixa, comparação mensal, reserva e simulações. Copiar o prompt não envia o JSON a terceiros.

## Sugestões e problemas

O usuário abre, lê e responde em Menu → Extras opcionais → Sugestões e problemas. O guia da Caju apresenta esse caminho. Em Só administrador → Gerenciar chamados, a equipe configurada em ADMINISTRADORES_DO_SISTEMA pode consultar a fila, responder, finalizar ou encerrar. Chamados finalizados bloqueiam respostas do autor e da equipe. A ação explícita Reabrir chamado fica disponível a ambos, registra um evento e exige espaço para mais uma resposta. Encerrado é definitivo. O botão Atualizar recarrega mensagens. Não há disparo de e-mail ou push.

A API usa a sessão do usuário e verifica o administrador no servidor. A conversa é da conta, independente da família. Um proprietário de família não ganha acesso aos chamados de outros membros. A listagem apresenta 20 registros por página e não expõe identificadores de contas. A fila administrativa ordena pela atualização mais recente. Os IDs usam tempo invertido para listar os chamados do autor por abertura decrescente com leitura crescente da chave. Escritas com versão desatualizada são recusadas.

A coleção chamados usa subcoleções mensagens e imagens. Imagens são buscadas sob demanda. Um anexo PNG, JPEG ou WebP de até 10 MB por mensagem é redesenhado no navegador e compactado para JPEG de até 340.000 bytes. A API limita o tamanho e verifica os marcadores do JPEG. Somente a rota de chamados aceita corpo de até 480 KiB. Há limite de 100 mensagens por conversa e de 12 envios por conta a cada 15 minutos, ou 80 na fila administrativa. A proteção é por autorização da API e regras do Firestore. O atendimento não usa as chaves privadas das famílias. O conteúdo fica armazenado até remoção administrativa e não entra na exportação financeira. Orientar usuários a ocultar informações pessoais ou bancárias.

## Validação

Auth e Firestore emulados, dados fictícios e Edge local em 390 × 844 e 1366 × 844. Conferência de escolha de família, cadastro, menu, exportação, gráfico, envio com imagem, leitura do anexo, resposta da equipe e passo do guia. Na integração, duas contas da mesma família não conseguiram ler os chamados uma da outra. A fila administrativa, a proteção contra resposta desatualizada e o ciclo de finalização, reabertura e encerramento foram exercitados.

## Avisos administrativos

Criação, reabertura e resposta do solicitante atualizam avisosChamados na mesma transação. A resposta da equipe remove o aviso. Cada chamado tem um aviso pendente com identificador, versão, tipo e data. A rota GET /api/chamados/avisos exige administrador e retorna os dez mais recentes, sem mensagens ou imagens. Chamados anteriores só geram aviso ao receber atividade. A fila completa continua em Gerenciar chamados.

O sino consulta ao abrir, ao entrar e a cada três minutos com a aba ativa. A leitura é local por administrador e navegador, independente da família. O acesso direto abre o chamado na fila administrativa. A consulta usa o índice simples de data.

No Início o gráfico fica recolhido e a consulta de análise só é montada ao expandir. O nome da família abre /familia no celular e desktop. A exclusão continua lógica, restrita ao dono e confirmada pelo nome.
