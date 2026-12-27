# Fase 5.7 — Preparação da assistente da Caju

## Estado padrão

Mantenha CAJU_IA e VITE_CAJU_IA ausentes. A interface omite a conversa e a nova opção de permissão. A API recusa envio e exclusão com 503. O radar continua independente. Não há SDK de IA, credencial, tarefa agendada ou chamada a fornecedor.

## Demonstração local

Com os emuladores locais de Auth e Firestore já iniciados no projeto demo-finance-board, execute no PowerShell a partir da raiz do repositório, em uma sessão descartável com emuladores vazios.

```powershell
$env:CAJU_IA = "demonstracao"
$env:VITE_CAJU_IA = "sim"
node apps/api/scripts/local-isolado.mjs
```

Abra Minha saúde financeira → Radar da Caju → Abrir conversa. O adaptador local devolve uma regra determinística sobre o último mês com registros. Não interpreta linguagem natural. Feche a sessão após o uso. A API exige também ambiente de desenvolvimento, projeto de demonstração e portas locais 9099 e 8080.

## Contrato e privacidade

- GET, POST e DELETE em /api/familias/{familiaId}/ia usam a sessão e a permissão ia. O dono tem acesso. Editores antigos não recebem a permissão automaticamente.
- POST exige Idempotency-Key e consentimento explícito para a pergunta, fornecedor e versão resumo-v1. A interface invalida o aceite ao editar. A pergunta livre pode conter dados pessoais. O usuário é orientado a omiti-los.
- A lista de dados permitidos contém moeda, mês, entradas, despesas e fluxo realizado em centavos dos três meses da janela. Títulos, categorias, IDs e histórico ficam fora do contexto enviado. Não registrar o corpo da requisição em logs.
- As dez últimas interações ficam cifradas em familias/{familiaId}/conversasIA/{uid}, campo resultado. O servidor decide o UID. A exclusão remove o conteúdo e muda a geração para impedir que respostas pendentes repovoem a conversa.
- O histórico serve à consulta pelo usuário. O fornecedor recebe só a pergunta atual. A interface exibe texto literal e links internos predefinidos. Nenhuma resposta autoriza pagamento ou alteração. O usuário precisa abrir e confirmar a operação nos formulários existentes.
- A cota mensal UTC por usuário é compartilhada entre famílias em usuarios/{uid}/usoIA/{mes}. A demonstração admite cinco consultas, zero tokens cobrados e zero dólares. O contador registra chaves de idempotência, tokens, custo e reserva em milionésimos de dólar. O histórico pode ser apagado sem zerar o consumo. Falhas após a reserva consomem a tentativa e mantêm a reserva por precaução.

## Antes de habilitar um fornecedor real

1. Implementar ProvedorIA no servidor e registrar explicitamente em selecionar, no arquivo apps/api/src/servicos/assistente.ts. Nenhuma variável atual habilita IA externa. Guardar credenciais somente no servidor.
2. Definir modelo, limite mensal por plano, teto monetário, preço e reserva máxima por solicitação. Limitar a saída no fornecedor e respeitar AbortSignal. Bloquear ferramentas, navegação e URLs arbitrárias. Reconciliar reservas pendentes com a cobrança real antes de liberar orçamento.
3. Revisar consentimento e retenção com o fornecedor escolhido. Trocar a versão ao ampliar o contexto. Definir expurgo para contas removidas, histórico e contadores antigos, além de um canal de exclusão após perda de acesso.
4. Validar preços, indisponibilidade, isolamento e revogação em ambiente controlado. Só depois liberar a interface com VITE_CAJU_IA=sim. Manter um mecanismo de desligamento no servidor.

## Conferência local

O script apps/api/scripts/conferencia-local.mjs exercita a API com dados fictícios. Inclui leitor sem permissão, serviço desligado, consentimento falso, rejeição de ação extra, pedido repetido, histórico cifrado, exclusão e cota sob concorrência. A demonstração não mede preços de fornecedores reais.
