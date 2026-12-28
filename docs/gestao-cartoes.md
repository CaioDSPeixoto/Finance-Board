# Ciclo de vida dos cartões

Em Cartões, abra um cartão e escolha Gerenciar cartão. Arquivar é a opção recomendada quando existem compras reais. A lista de arquivados permite voltar ao detalhe e reativar.

## Arquivar

Preserva as faturas no planejamento, nas notificações, no patrimônio e na exportação. Permite consultar, pagar e estornar. O cartão sai dos limites ativos, da simulação de compra e das opções de novas compras e importações. O campo arquivado é independente de ativo, pois o cartão ainda tem histórico e obrigações. Registros antigos sem o campo continuam disponíveis.

Exige editarCartoes e, se houver assinaturas a pausar, editarFixos. A pausa ocorre no aplicativo. O banco e os serviços contratados continuam cobrando normalmente. Reativar não retoma as assinaturas automaticamente.

## Exclusão

Apenas o dono pode conferir e excluir. Revisar exclusão escolhe o fluxo com base nos vínculos. Sem documentos relacionados nem limite anterior consumido, basta a confirmação simples. Nos demais casos há prévia, confirmação explícita e reautenticação com senha. O servidor confere o usuário, limita tentativas e compara as versões da prévia na transação de gravação.

A exclusão definitiva remove cartão, faturas, itens, parcelas futuras, pagamentos e respectivos estornos, conferências, tetos e assinaturas do cartão. Os efeitos líquidos dos pagamentos são devolvidos aos saldos das contas do aplicativo. Lançamentos externos pagos pelo cartão são reabertos só pela parcela vinculada. Pendências removidas deixam de aparecer na projeção. Não há comunicação com o banco. O histórico de auditoria e os resumos de importações são mantidos. Um lote cujos lançamentos foram removidos não pode mais ser revertido.

Vínculos inconsistentes, conta indisponível, alteração após a prévia ou mais de 450 documentos envolvidos bloqueiam a exclusão. Esse limite conservador evita fracionar uma exclusão em gravações parciais. Arquivar continua disponível para históricos grandes, respeitando o limite de assinaturas da operação.

## Revisão das demais funções

| Área | Ações verificadas no código |
|---|---|
| Contas | Renomear e excluir com transferência dos vínculos a uma conta de destino |
| Lançamentos | Editar, estornar, excluir e restaurar avulsos elegíveis |
| Fixos | Editar, pausar, retomar, encerrar e excluir conforme vínculos |
| Assinaturas | Alterar valor, pausar, retomar, pular e encerrar |
| Metas | Editar e encerrar com tratamento do saldo reservado |
| Família | Gerenciar membros, cancelar convites e excluir a família |
| Categorias | Listagem das categorias padrão. Não há gerenciamento completo de categorias personalizadas |

A revisão dessas áreas foi estática. As validações funcionais e visuais foram focadas em cartões.

## Validação local

Auth e Firestore emulados em demo-finance-board. No cenário integrado, a exclusão de um cartão sem uso passou pela confirmação simples. Em outro cartão, o arquivamento impediu nova compra e permitiu pagar e estornar uma antecipação. A assinatura permaneceu pausada ao reativar. A exclusão simples com vínculos, o acesso sem permissão, a versão vencida e a senha errada foram rejeitados. A exclusão final devolveu R$ 95 à conta, retirou R$ 50 em aberto da próxima fatura e reabriu o lançamento de R$ 45.

No Edge em 390 × 844 e 1366 × 844 foram conferidas as telas de arquivamento, listagem, reativação, exclusão simples e prévia com senha. Dados fictícios, sem acesso à produção nem testes unitários.
