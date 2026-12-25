# Fase 1 — Estabilidade e segurança

## Antes da publicação

No Firebase Authentication, habilite o provedor de e-mail e senha e a opção de login por link de e-mail. Autorize o domínio do front e confira ORIGEM_PERMITIDA. O usuário solicita o link em Recuperar conta e informa novamente o e-mail, o dado de recuperação já cadastrado e a nova senha. É possível colar o link completo recebido. A API exige o código e confere a identidade retornada antes de trocar a senha. Mantenha os segredos e as chaves atuais. Não redefina a senha diretamente no console, pois isso não atualiza a proteção da chave privada.

Publique a API antes do front. A nova interface depende de pagamentoEm no contrato. A versão anterior da API pode ignorar esse campo. Uma chave de idempotência antiga sem identificação da operação resulta em conflito. Confira o histórico antes de reenviar.

## Ambiente descartável

Use Node 24, Java 21 e Firebase CLI. Instale as dependências com npm ci em apps/api e apps/web. Na raiz, em um terminal, execute

    firebase emulators:start --only auth,firestore --project demo-finance-board --config firebase.local.json

Em outro terminal, na raiz, execute

    node apps/api/scripts/local-isolado.mjs

Abra http://localhost:5173 com a conta temporária exibida no terminal. Use um perfil de navegador separado. O script aponta os dois SDKs e as chamadas REST para o computador local. Não precisa de conta de serviço. Não importe dados reais. A cada reinício use emuladores vazios, pois os segredos são descartáveis. Encerre os dois processos com Ctrl+C. Os links de e-mail do emulador aparecem no terminal.

## Conferência financeira sem banco

Use uma exportação JSON já existente e mantenha o arquivo fora do repositório. Na raiz, execute

    node apps/api/scripts/reconciliar.mjs "caminho/arquivo.json"

A ferramenta só lê o arquivo. Verifica pagamentos, estornos, efeitos em contas, parcelas repetidas, faturas, cartões, vínculos e reservas de metas. Saída 0 indica que as regras verificadas não encontraram divergências, 1 indica falha de leitura ou estrutura e 2 indica divergências. O relatório contém identificadores e motivos. Não altera o saldo. Compare divergências com extratos antes de qualquer correção. A geração de uma nova exportação no serviço hospedado consome leituras.

## Conferência manual futura no ambiente isolado

- Registrar uma entrada e uma saída já quitadas. Conferir o histórico, estornar e comparar o saldo.
- Conferir que um membro sem permissão de pagamento não cria um lançamento já quitado.
- Conferir vencimentos antigos e a transição de mês, inclusive em fevereiro.
- Verificar compras parceladas, pagamento parcial, estorno e transferência para reserva.
- Confirmar o fluxo de recuperação e a invalidação das sessões anteriores.
- Interromper o emulador e verificar que erros não aparecem como saldo zero ou ausência de faturas.

## Consumo

A versão da família é consultada a cada 90 segundos com a tela ativa e ao retornar ao app. Os dados financeiros mais acessados ficam atuais por um minuto, sujeitos à invalidação após mudanças. O resumo considera contas em aberto antigas. As notificações compartilham a leitura de cartões e faturas na própria requisição. O custo depende do histórico de faturas e de itens com quitado falso. Não há estimativa de economia total sem medição.
