# Fase 6.5 — Preparação para PostgreSQL

## Decisões

O Firestore continua como fonte única. A fase introduz contratos por caso de uso, sem ORM, banco adicional, escrita dupla ou mudança de API. O usuário autenticado continua identificado pelo UID do Firebase Auth. Cada operação pertence a uma família. A autorização acontece antes da leitura e a versão da participação é conferida novamente na transação.

A primeira fronteira de escrita cobre orçamento, ajuste, transferência, resgate e estorno de transferência. As leituras incluem análise, extrato e planejamento. Os serviços recebem valores de domínio e o adaptador preserva os documentos, caminhos e formatos cifrados existentes. Não se passa uma consulta do SDK para um contrato de domínio.

## Como o código ficou

| Responsabilidade | Onde alterar |
| --- | --- |
| Contratos de leitura, escrita e unidade de trabalho | `apps/api/src/repositorios/financeiro.ts` |
| Escolha explícita do adaptador, hoje somente Firestore | `apps/api/src/repositorios/index.ts` |
| Consultas de contas, vencimentos, faturas, planejamento, análise, lixeira e extrato | `repositorios/firestore/consultas.ts` |
| Persistência de movimentos, orçamento e auditoria | `repositorios/firestore/escrita.ts` |
| Cálculo de efeitos, validação de reservas, saldo esperado, estorno e categoria | `servicos/movimentacoes.ts` |
| Identificação de pedidos e conflito de repetição | `repositorios/idempotencia.ts` |
| Transação nativa, validação do vínculo, versão e registro do resultado | `servicos/transacoes.ts` |
| Política de campos e compatibilidade de leitura | `cifra/camposDaFamilia.ts` |
| Snapshots, contagem de leituras e operações especiais do SDK | `cifra/cifraNoFirestore.ts` |

Os caminhos abreviados começam em `apps/api/src`. O frontend, OpenAPI, autenticação, regras e dez índices compostos permanecem iguais. Nenhum segredo ou variável nova é necessário. A conta padrão virtual é materializada somente ao gravar. A transferência reutiliza os saldos lidos na transação, evitando uma segunda leitura das mesmas contas.

### Contrato para outro adaptador

1. A rota valida o pedido. O serviço verifica papel e permissão. O repositório recebe a família explicitamente. Não aceitar identificadores de família vindos de objetos financeiros internos.
2. Uma execução da unidade de trabalho recebe um único contexto e uma função. O adaptador verifica a versão do membro também nos reenvios. Resolve a chave por família, UID e chave de idempotência. Mesma assinatura devolve o resultado anterior. Assinatura diferente devolve 409. Preservar a serialização dos pedidos existentes, incluindo a distinção entre transferir e operar.
3. Ler antes de alterar. Em uma tentativa de transação, manter a mesma conexão e visão dos dados. Bloquear contas em ordem estável e tratar conflitos de versão, inclusive criação concorrente da conta padrão e de um orçamento ausente. Em falha de serialização, repetir a unidade inteira com limite de tentativas. Evitar entregas externas dentro da função repetível.
4. Gravar efeitos, movimento, histórico, incremento da versão familiar e resultado de idempotência juntos. Qualquer erro desfaz o conjunto. Não criar lançamentos de receita ou despesa para uma transferência. Impedir segundo estorno, estorno de resgate e ajuste direto de reserva.
5. Análise usa o intervalo [início, fim). Extrato usa os dois limites inclusivos. O planejamento inclui atrasados. A consulta de faturas mantém pendências antigas. O campo `indexada` representa o estado do preenchimento de `consultarAte` no legado. O adaptador futuro deve fornecer a mesma cobertura. A revisão é opaca para o cliente e muda em cada alteração.
6. O valor monetário é inteiro em centavos no domínio. Validar a faixa de inteiro seguro ao devolver números ao JavaScript. Data financeira é civil no fuso da família. Eventos de auditoria têm instante absoluto.

## Modelo relacional proposto

Diagrama lógico parcial. Os nomes abaixo são futuros. A API atual não cria tabelas.

```mermaid
erDiagram
  USUARIOS ||--o{ MEMBROS : participa
  FAMILIAS ||--o{ MEMBROS : possui
  MEMBROS ||--o{ PERMISSOES : recebe
  FAMILIAS ||--o{ CONTAS : possui
  FAMILIAS ||--o{ CATEGORIAS : define
  CATEGORIAS ||--o{ ORCAMENTOS : limita
  CONTAS ||--o{ TRANSFERENCIAS : origem
  CONTAS ||--o{ TRANSFERENCIAS : destino
  CONTAS ||--o{ AJUSTES : recebe
  CONTAS ||--o| METAS : reserva
  FAMILIAS ||--o{ CARTOES : possui
  CARTOES ||--o{ ASSINATURAS : cobra
  CARTOES ||--o{ FATURAS : gera
  CARTOES ||--o{ COMPRAS : agrupa
  COMPRAS o|--o{ LANCAMENTOS : parcelas
  FATURAS o|--o{ LANCAMENTOS : agrupa
  FIXOS o|--o{ LANCAMENTOS : origina
  METAS o|--o{ LANCAMENTOS : planeja
  CONTAS ||--o{ PAGAMENTOS : movimenta
  LANCAMENTOS o|--o{ PAGAMENTOS : baixa
  FATURAS o|--o{ PAGAMENTOS : quita
  FAMILIAS ||--o{ HISTORICO : registra
  MEMBROS ||--o{ IDEMPOTENCIA : solicita
```

### Chaves e mapeamento

Conservar IDs como texto, inclusive IDs compostos e `padrao`. Usar chave primária (familia_id, id) nos registros familiares. Cada referência carrega familia_id na chave estrangeira, mesmo quando o ID parece global. Tratar vínculos históricos com membros removidos sem apagar auditoria ou resultados de reenvio. Não vincular a retenção do histórico à existência da participação ativa.

| Origem | Destino e restrições propostas |
| --- | --- |
| usuarios, familias, membros, convites | UID externo único, famílias com fuso e versão, participação única por família e UID, permissões por ação. Preservar chaves protegidas, preferências e convites de sistema sem família. |
| contas, ajustes, transferencias | Conta com saldo inicial e efeitos. Ajuste com motivo e delta. Duas contas distintas na transferência, referência ao movimento original com no máximo um estorno. Preservar transferências históricas de contas já unificadas antes de impor a restrição. |
| categorias, orcamentos, tetos | Orçamento único por família, competência e categoria. Zero remove o orçamento. Distinguir teto geral de limite por cartão. |
| cartoes, faturas, conferencias | Identidade do cartão, datas de corte e vencimento, competência, valores pagos, rolados e saldo anterior. Fatura única por família, cartão e competência. Conferência separada da baixa. |
| lancamentos, fixos, assinaturas | Preservar origem, revisões, exclusões, pausas, próximo ciclo, parcelamento e vínculo com fatura. Construir compras pelo compraId das parcelas. Não inventar parcelas anteriores de compras em andamento. |
| metas, pagamentos | Preservar reserva, prazo, aporte, conta de destino, pagamento parcial, estorno e vínculo com lançamento ou fatura. Não contar a quitação de fatura como nova compra. |
| historico, idempotencia | Eventos com autor, entidade e instante. Unicidade do pedido por família, UID e chave. Preservar assinatura e resposta protegidas. |
| Dados auxiliares | Inventariar exportações por usuário, uso de IA, dispositivos push, notificações, sessões, recuperação, limites e chaves antes da migração. Definir por serviço o que continuará no Firebase. Conquistas e projeções continuam calculadas. |

Índices candidatos no destino incluem família e vencimento, família e conta e data, as duas direções das transferências, parcelas por compra e histórico por família e instante. Medir com dados sintéticos antes de escolher os índices definitivos.

### Criptografia e portabilidade

Preservar o contexto lógico `familias/{familiaId}/{colecao}/{id}|{campo}`, inclusive grafia e maiúsculas. Para dados da própria família preservar `familias/{familiaId}|{campo}`. O futuro adaptador deve restaurar os nomes originais antes da leitura e manter a associação de cada pacote ao seu contexto. Uma nova tabela de compras não muda automaticamente o contexto de uma parcela. Não fazer cópia de texto aberto para logs ou staging.

Guardar pacotes cifrados em colunas de texto ou campos estruturados compatíveis. Somar em memória após leitura autorizada. Não converter pacotes para bigint nem prometer SUM sobre valores cifrados. Datas civis podem usar date, instantes timestamptz, versões precisam manter a precisão ou preservar a revisão legada como texto. Tratar tipos especiais, nulos e campos ausentes explicitamente.

## Migração futura e reversão

### Antes da troca

- Concluir a extração das escritas de lançamentos e baixas, cartões e faturas, metas e fixos, edição de contas, categorias, assinaturas e demais operações. O resumo ainda pode materializar recorrências pelos serviços atuais. Autorização, exportação, usuários, família, convites, notificações, recuperação e tarefas agendadas ainda dependem do Firebase. Trocar apenas o arquivo index.ts hoje deixaria dados divididos.
- Substituir gradualmente as projeções legadas flexíveis (`Registro`) por tipos por entidade, validar documentos históricos e mapear revisões e dados ausentes. Manter o contrato HTTP e o UID do Auth. Não executar migração usando a exportação para IA, que é uma visão funcional e não contém todo o estado interno.
- Implementar um adaptador SQL em ambiente isolado, junto com migrações de esquema versionadas, inventário de coleções e ferramenta de cópia retomável. Incluir registros excluídos, vínculos, subcoleções, dados privados, documentos sem pai e material de recuperação protegido. Ensaiar restauração e cópia reversa com dados fictícios.
- Comparar leituras equivalentes com as mesmas permissões, família, data e fuso. Exigir zero divergência de centavos, IDs, contagens, permissões, pendências, reservas, limite usado, faturas, estornos, parcelas, projeções e histórico. Bloquear a troca diante de pacote ilegível, órfão sem classificação ou vazamento entre famílias.

### Corte proposto com janela de manutenção

1. Pausar todas as mutações, inclusive rotinas agendadas, reenvios e leituras que gravam. Drenar requisições e registrar a versão por família. Manter cópia restaurável e protegida do original.
2. Copiar primeiro identidades, chaves protegidas, famílias e vínculos. Depois contas, categorias, cartões, metas, fixos e assinaturas. Por último movimentos, faturas, conferências, históricos e dados auxiliares. Resolver referências cíclicas antes de validar restrições. Usar lotes retomáveis e registrar somente contagens e divergências sem conteúdo privado.
3. Reconciliar o destino com a origem congelada. Publicar o novo adaptador em modo de leitura, validar sessões e resultados e manter o Firestore intacto. Habilitar escrita somente após aprovação e ensaio do retorno. Manter um único banco gravável.
4. Antes da primeira escrita SQL, reverter selecionando a versão anterior e reabrindo a origem. Após a primeira escrita SQL, congelar o destino, copiar de volta o delta completo desde o corte, incluindo exclusões, idempotência e permissões. Reconciliar novamente antes de liberar o Firestore. Se não houver delta confiável, manter manutenção e restaurar a partir do último estado íntegro com reaplicação auditada. Não retornar para uma cópia desatualizada.
5. Nesta fase, para reverter apenas a refatoração, basta restaurar a versão anterior da API. Não houve alteração do esquema persistido.

## Validação local da fase

Em ambiente com Firebase CLI e Java locais, na raiz do repositório:

```sh
firebase emulators:start --only auth,firestore --project demo-finance-board --config firebase.local.json
```

Em outro terminal, na raiz:

```sh
cd apps/api
node node_modules/typescript/bin/tsc --noEmit
node scripts/conferencia-local.mjs
```

A conferência usa Auth em 127.0.0.1:9099 e Firestore em 127.0.0.1:8080. O roteiro cria dados fictícios, usa segredos efêmeros e push simulado. Não depende de uma conta real. Houve timeout na conexão inicial com Auth. Após reiniciar os emuladores, duas execuções integradas terminaram com código zero, incluindo a conferência final após extrair a política de idempotência. A verificação de tipos também passou.

A conferência adicional parte de uma transferência de 5.000 centavos, estorno e ajuste de 1.000 centavos. Dois pedidos simultâneos do ajuste com a mesma chave devolvem o mesmo ID. O extrato precisa conter três movimentos, variação líquida de 1.000 centavos e o motivo legível. Reutilizar a chave com outro valor e repetir o ajuste com saldo esperado antigo resultam em 409. O roteiro também cobre permissões, cartões, metas, resgate, análise, jornada, exportação e recuperação de acesso.

Não foram executados testes unitários, operações em produção ou validações contra PostgreSQL. O emulador não comprova disponibilidade de índices, latência ou consumo em produção.
