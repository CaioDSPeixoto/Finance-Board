# Caju 1.10.5 a 1.10.7

## 1.10.5 — Uso no celular

Deslize horizontal de 55 px no seletor mensal, com limite de projeção e botões preservados. Resposta tátil curta quando suportada, respeitando movimento reduzido. Campos monetários pedem teclado decimal com ação de concluir. Ajuste global de formulários e diálogos à área visível. Sem rede, as mutações da API são recusadas antes do envio e a consulta ao resumo em memória continua disponível. Não existe fila financeira offline.

Atalhos para Lançamentos, Planejar e Metas no manifesto web e no Android a partir da API 25, usando somente destinos locais permitidos. Reinstalar o APK atualizado para os atalhos nativos. Avaliação do widget: adiado para evitar replicar sessão e saldos fora da aplicação. Os atalhos não exibem dados financeiros.

## 1.10.6 — Caju

Retrospectiva mensal ou anual em Conquistas, carregada ao abrir. Fluxo realizado separado de despesas por vencimento. Período atual parcial. A Caju usa as ilustrações existentes com duas novas reações animadas, atenção e celebração, respeitando movimento reduzido. Mensagens de primeiro aporte do mês, reforço e conclusão. Frequência diária adicional por navegador, pessoa e família para sinalizar dicas novas. Humor rotativo sem criar notificações extras. Sem IA ou novas integrações.

## 1.10.7 — Auditoria financeira

### Metas e reserva

O alvo total continua em reais. Ao criar ou editar uma reserva ou meta sem prazo, escolha o padrão anterior, um valor mensal ou uma porcentagem entre 0,01% e 100% de 1 a 50 entradas fixas ativas da família. Na meta com data, vale o cálculo pelo prazo. Retornar ao prazo limpa a regra opcional. A configuração não é uma autorização de transferência.

A API grava regraMensal como um campo cifrado opcional. Valor fixo usa valorCentavos. Percentual usa pontosBase (1250 equivale a 12,5%) e fixos com os IDs selecionados. A validação transacional recusa IDs inexistentes, repetidos, pausados ou de despesas. Com a regra salva, contam os lançamentos de entrada do mês por vencimento e fixoId, mesmo pendentes, considerando o início do acompanhamento. Uma ocorrência excluída não entra. Uma ocorrência mantida após pausar a série ainda conta naquele mês. O formulário estima pelos cadastros e o plano usa os lançamentos efetivos. O cálculo soma antes de arredondar ao centavo, limita ao que falta para o alvo e desconta os aportes do mês para a indicação restante. A recomendação também respeita a folga. A opção Guardei continua disponível. O filtro de opcionais em Lançamentos e Início é preservado.

### PDF

No cartão, abra Importar fatura. Use Opções do PDF antes da seleção se houver senha ou datas sem ano. O PDF.js é carregado sob demanda com worker local. Até 8 MB, 40 páginas e 500 movimentos por PDF. O módulo e o worker não integram o pré-cache inicial. Arquivo e senha não são enviados à API. O nome do arquivo e as linhas confirmadas são registrados no histórico da família como nas demais importações.

O leitor agrupa texto por posição, procura data, descrição e valor em reais com vírgula, e aceita mês numérico ou abreviação brasileira. Sem ano, meses posteriores ao vencimento informado pertencem ao ano anterior. A revisão é obrigatória e a seleção em massa fica desativada no PDF. Só confirme após comparar datas, sinais, parcelas e total com o documento. Linhas partidas, duas colunas, moedas estrangeiras e documentos digitalizados podem ser ignorados ou exigir digitação manual. A contagem de linhas com data descartadas não mede todas as omissões. Sem OCR. Alternativas disponíveis são lançamento manual, CSV e OFX. Não há suporte universal por banco.

### Conferências nos emuladores

Dados sintéticos, Auth e Firestore locais no projeto demo-finance-board. Sem testes unitários nem chamadas a dados de produção.

- A conferência de integração de apps/api/scripts/conferencia-local.mjs terminou com êxito. Duas expectativas antigas foram atualizadas. Chamados finalizados recusam resposta até a reabertura explícita. Remover orçamento não altera selos, pois o selo de orçamento foi retirado. A conferência inclui transferências e estornos, pagamentos de fatura, limites, antecipação parcial, dívida remanescente, metas e resgate, histórico, autenticação, acesso de leitores, exportação com senha e push simulado. Não equivale a auditoria externa.
- Com --volume, 36 faturas e leitura indexada retornaram estimativas de 5 documentos no resumo, 12 no plano, 4 em notificações e 2 nos cartões. Sem a marcação de índice, foram 40, 44, 39 e 37 na mesma amostra. O cenário inclui dívida anterior à janela.
- Com --volume --parcelas, 84 compras de 24 parcelas a partir do fechamento corrente. O plano de 24 meses terminou com 2.016 parcelas, saldo de −R$ 5.646 e 2.052 leituras estimadas em 226 ms numa execução. A exportação JSON de 1.860.113 bytes incluiu as 2.016 parcelas, com projeção padrão de 12 meses. A consulta completa de 12 meses estimou 2.040 leituras. GET /ritmo reutiliza o cálculo sem ler limites e compras individuais, preserva faturas e retornou os mesmos compromissos, recebimentos e total anterior em 20 leituras estimadas. As métricas são locais, não representam faturamento. Consultar o planejamento completo e exportar famílias grandes continuam operações caras.
- Salário R$ 4.000 e aluguel R$ 1.000 a 12,5% produziram R$ 625, excluindo garagem de R$ 300. Aluguel e garagem a 10% produziram R$ 130. Trocar por R$ 175 fixos e voltar preservou o alvo. A API rejeitou lista repetida e ID ausente. Exportação conferida com 1.250 pontos-base. Guardar R$ 100 deixou R$ 525 sugeridos. Tentativa de R$ 50 offline não alterou o saldo após reconexão.
- PDF sintético com duas compras, um estorno e uma linha com duas moedas. Três linhas reconhecidas, estorno separado e linha ambígua descartada. Compra de R$ 125,90 confirmada uma vez. Na releitura com e sem ano, a compra ficou desabilitada com o total preservado. PDFs protegidos e layouts reais de bancos não foram validados.
- Edge local em 390 × 844 e 1366 × 768. Conferidos Início, retrospectiva, seleção de entradas e PDF sem excesso horizontal. Janela de 360 × 390 para simular o teclado, gesto dezembro–janeiro, alerta offline, histórico de novidades e ação para Metas. Não foram inspecionados individualmente todos os formulários, temas ou teclados. TypeScript da API e web, contrato OpenAPI, build web e PWA e assembleDebug Android offline concluídos. O Vite sinaliza o tamanho do módulo PDF de aproximadamente 509 kB antes de gzip. Vibração, atalhos do launcher, atualização de APK instalado, entrega real de push e biometria física não foram exercitados.

### Implantação

Publicar primeiro a API com a nova rota e a regra de metas, depois web e APK. Versão consolidada 1.10.7. Não há migração de documentos ou índice adicional previsto. Não reverter a API para uma versão que ignore a regra ao editar metas personalizadas. A compilação Android de depuração usa localhost.
