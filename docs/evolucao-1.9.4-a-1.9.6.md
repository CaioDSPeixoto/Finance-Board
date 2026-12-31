# Evolução 1.9.4 a 1.9.6

## Dicas e datas comemorativas

A lâmpada sinaliza conteúdo novo, sem reiniciar à meia-noite. A última assinatura SHA-256 é local por pessoa, família e tela. Tocar na Caju permite reler. Limpar o navegador ou mudar de aparelho reinicia a memória.

Em 01/01, 01/05, 31/10, 25/12 e 31/12 o sino mostra uma mensagem da Caju pelo dia civil da família. Push usa o cron existente, permissão de membro, chaves do aparelho e horário de silêncio. Datas comemorativas podem ser desmarcadas em Avisos. Uma única entrega combina saudação e lembrete, com reserva por dispositivo e data. Inscrições antigas sem chaves precisam ser renovadas. Uma execução durante silêncio não garante reenvio se o cron só rodar no dia seguinte. Nenhum índice novo.

## 1.9.4 · Auditoria financeira

Cenário local em 31/12/2026, fuso Australia/Sydney, conta R$ 2.450,50, aluguel R$ 1.100 e salário R$ 4.200 em 06/01. Duas compras de R$ 600 em 3x, cartões com fechamento diferente. Livre R$ 1.350,50 e janeiro projetado R$ 5.350,50.

- Despesa retroativa de R$ 100 reduz o livre para R$ 1.250,50. Baixa de R$ 40 e estorno preservam o livre. Exclusão devolve R$ 100.
- Antecipar R$ 50 reduz o caixa e libera R$ 50 de limite. Pagamento parcial com rolagem transfere R$ 150 para fevereiro, sem duplicar a saída. Quitação de R$ 200 libera R$ 200. Estornos restauraram os saldos nos dois painéis.
- Correção do máximo atribuível às parcelas futuras pelo aberto de cada fatura. Em faturas mistas não há rateio por item. A parte rolada segue na dívida da próxima fatura.
- O sino busca somente categorias sem título utilizável e deduplica referências no histórico. Nenhuma estimativa de economia de produção.

## 1.9.5 · Importação assistida

Abra apenas os arquivos que deseja revisar. O vencimento é sugerido quando a data no nome coincide com o ciclo do cartão. CSV com compras todas positivas recebe o sinal inicial positivo, sempre editável. Nenhum movimento é gravado sem confirmação. Com vários arquivos, o resumo sinaliza pares de cobranças do mesmo estabelecimento, com o mesmo sinal e uma ocorrência por mês consecutivo. Aumento de 100% ou mais é destacado como fora do padrão. São indícios, não uma classificação definitiva.

Reconhecimento de "Parc. 02/06", "Parcela 2 de 6" e " - 2/6". A projeção de parcelas iguais continua opcional. A memória optativa por navegador propaga a categoria corrigida após salvar para arquivos já abertos, preservando escolhas explícitas. O resumo mostra quantidade, fechamento, redução de limite e compromisso com parcelas futuras. O histórico permite ao dono reverter o lote, sujeito às verificações transacionais existentes. Assinaturas e pagamentos feitos à parte não fazem parte da reversão.

## 1.9.6 · Caju proativa

As regras rodam com o resumo e o plano existentes. Não há serviço externo de IA, novo agendador ou consulta extra para a análise. A Caju compara o caixa sem reservas com compromissos anteriores à próxima entrada em aberto. No Início, a janela é de sete dias e a entrada pode ser de qualquer tipo. O Planejar usa o horizonte do plano, incluindo estimativas e metas. Uma entrada prevista não é uma garantia. Compromissos no mesmo dia da entrada não entram no aviso de antecipação.

A sugestão de gasto e o ritmo diário reservam também as contas da janela que caem no mês seguinte antes da próxima entrada. Sem entrada na janela, são reservados todos os vencimentos da janela do mês seguinte. O saldo livre contábil é preservado. O Planejar agrupa finais de parcelas em faturas abertas sem antecipação ou rolagem ambígua. O valor anterior de uma assinatura é salvo em campo monetário cifrado nas próximas alterações e comparado no mês da edição. Aumentos observados apenas em arquivos são sugestões da revisão. Avisos financeiros detalhados ficam na sessão autenticada.

## Verificações locais

- Simulação de 31/12 em família fictícia. Dois dispositivos de teste com preferências distintas. O agendador em modo simulado retornou 1 envio, depois 0 e nenhuma falha. Não foi usado provedor de push real. O sino exibiu a mensagem de virada. O atalho de push agora tem prioridade sobre o anúncio da versão na abertura.
- Assinatura de R$ 39,90 reajustada para R$ 49,90 e finais de parcelamento em março e abril. O sinal deixou de aparecer ao retornar sem alterações.
- Três faturas CSV sintéticas. Detectados 3 itens parcelados, possível reajuste e valor fora do padrão. Importação de duas linhas de R$ 45,80 ao todo e reversão pelo histórico. Conferência de um adiantamento de R$ 50 no total futuro de R$ 1.200 para R$ 1.150 e retorno a R$ 1.200 após estorno.
- Despesa de R$ 1.500 em 03/01 antes da entrada em 06/01. Falta prevista de R$ 149,50 com R$ 1.350,50 livres em dezembro.
- Conferência visual no Edge local em 390 × 844 e 1366 × 844 do Início com recomendação de R$ 0 na virada, Caju no Planejar, sino, preferências push, resumo multiarquivo, confirmação e reversão. Nenhuma rolagem horizontal nos recortes. Desativação do canal comemorativo e ativação dos demais no modo simulado.
- Versão 1.9.6 consolidada localmente. Contrato regenerado, TypeScript na API e web, build Vite e conferência de versão. Avisos de tamanho de pacotes e compatibilidade futura do carregador do Vite. Sem testes unitários, dados de produção, verificação em aparelho físico ou garantia de entrega pelo sistema operacional. CSV sintético utilizado, sem nova homologação por banco ou formato OFX nesta rodada.
