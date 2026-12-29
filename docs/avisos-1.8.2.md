# 1.8.2 · Avisos no aparelho

No sino ou em Configurações, abra Avisos da Caju neste aparelho. Ative o push, conceda a permissão, escolha os tipos e envie um teste. Renove em até 90 dias. Uma família por navegador. Inscrições anteriores recebem o aviso genérico até serem renovadas.

O resumo diário de contas e faturas usa o cron existente das 14 UTC. As preferências de silêncio usam horas inteiras no fuso da família, inicialmente das 20h às 8h. Se a execução cair no silêncio, o resumo não sai naquele horário. O teste manual ignora o silêncio, limitado a três por conta a cada 15 minutos.

Movimentações de outros membros (compras, lançamentos, pagamentos e faturas) e respostas da equipe são opcionais. O envio acontece após a gravação, sem lotes importados ou reenvios idempotentes. Agrupamento por dispositivo, 15 minutos para movimentos e um minuto para suporte. Eventos silenciados não são reenviados. A entrega é de melhor esforço. O sinal contém somente o tipo e, para suporte, o identificador do chamado, com criptografia Web Push. Ao tocar, a aplicação exige sessão e permissões. Não há detalhes financeiros na tela bloqueada.

## Operação

Siga [as variáveis da fase 6.3](fase-6-3.md). Sem configuração, a API não envia push. O modo ativo consulta dispositivos por família ou usuário após eventos elegíveis, até 100 documentos. Revalida acesso e reserva o intervalo antes de enviar. O envio pode adicionar latência e leituras ao Firestore. O modo local usa push.invalid, chaves efêmeras e nenhum envio externo. Com os emuladores locais, a interface de desenvolvimento permitiu cadastrar, simular o teste e desativar. Isso não confirma a entrega pelo sistema operacional.

## Configuração na Vercel

No projeto da API, em Settings → Environment Variables, selecione Production. Confirme AMBIENTE=producao, PUSH_MODO=ativo e PUSH_CONTATO=mailto: seguido de um e-mail válido. Em um terminal privado na raiz, execute `node scripts/gerar-segredos-push.mjs`. Copie os três valores para PUSH_VAPID_JWK, PUSH_SEGREDO e CRON_SECRET. Preserve valores já configurados. Não envie segredos ao Git, chat ou frontend. Faça redeploy da API e confira o cron /api/cron/push às 14 UTC. A web também precisa estar atualizada para disponibilizar os controles e o vínculo Android.
