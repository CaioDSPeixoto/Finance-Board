# Fase 6.3 — Avisos push da Caju

No sino, abra **Configurar avisos neste aparelho**. A mesma seção fica nas configurações. A inscrição exige permissão da família e autorização do navegador. Cada navegador recebe avisos de uma família por vez. Trocar a família de uso não substitui a inscrição até ativar os avisos na nova família.

## O que dispara

- Contas a pagar em aberto, excluindo metas, compras de cartão e registros removidos.
- Faturas de cartões ativos com fechamento anterior a hoje e saldo aberto, usando o campo consultarAte. Para famílias antigas, conclua a indexação de faturas existente.
- Cada aparelho pode escolher contas, faturas ou ambas e antecedência de zero, um ou três dias. O agendador agrupa os itens, identifica a passagem de próximo para hoje e atrasado e envia no máximo um aviso diário. Para um grupo inalterado, aguarda três dias.
- O agendador não abre as chaves financeiras. Os alertas de limite, teto e histórico continuam no sino. O push vazio aciona uma mensagem genérica do service worker. O toque abre o sino da família associada no navegador, sujeito à sessão e ao acesso atual.

## Ativação futura na API

O recurso vem desligado. Nenhuma chave privada vai para o frontend. No projeto da API, configure segredos independentes e mantenha-os no gerenciador de segredos. Não os envie ao repositório.

| Variável | Formato |
| --- | --- |
| PUSH_MODO | ativo |
| PUSH_CONTATO | mailto: seguido do e-mail operacional |
| PUSH_VAPID_JWK | Objeto JSON da chave privada EC P-256 no formato JWK, incluindo x, y e d |
| PUSH_SEGREDO | 32 bytes aleatórios codificados em base64url para cifrar os endpoints |
| CRON_SECRET | Segredo aleatório de pelo menos 32 caracteres para autenticar o agendador |

Para gerar o JWK, use generateKeyPairSync de node:crypto com tipo ec e namedCurve prime256v1. Exporte privateKey em formato jwk. Para cada segredo, use uma chamada independente a randomBytes(32).toString("base64url"). Guarde as chaves de forma persistente. Se trocar as chaves, planeje remover as inscrições antigas e reinscrever os aparelhos.

Publique a API e o frontend com HTTPS. O arquivo apps/api/vercel.json agenda GET /api/cron/push às 14 UTC. A rota verifica o Bearer quando configurada. Sem PUSH_MODO responde 204 antes de consultar o banco. O envio aceita endpoints de Chrome/FCM, Firefox, Apple e Windows nos hosts previstos no código e rejeita redirecionamentos. Não requer SDK Firebase Messaging no navegador.

## Operação e limites

O agendador processa até 100 dispositivos por chamada, priorizando a próxima verificação mais antiga. A janela de entrega é das 8h às 19h59 no fuso da família. Uma única execução diária não cobre fusos fora dessa janela. Amplie a frequência e monitore o consumo antes de escalar. Cada execução lê as inscrições elegíveis, o vínculo e os documentos em aberto, aproveitando a mesma consulta por família. Não é preciso alterar as regras de acesso do Firestore.

A inscrição vence em 90 dias. Salvar novamente renova. Há até cinco aparelhos por conta. A saída tenta cancelar a inscrição no navegador. A saída global e a recuperação da conta removem os registros do usuário. A rotina descarta permissões revogadas, dispositivos vencidos e respostas 404/410. A reserva anterior ao envio evita repetições simultâneas e pode adiar novas tentativas se houver falha de transporte. Um aceite do serviço push não garante exibição no aparelho.

## Conferência local

A conferência integrada usa apenas Auth e Firestore locais no projeto demo-finance-board. O modo simulado só aceita push.invalid e retorna resultados em memória. Cobre permissão, validação de destino, autenticação do cron, concorrência, remoção e revogação. Entrega real, instalação física e ativação do cron na Vercel ficam fora da simulação.
