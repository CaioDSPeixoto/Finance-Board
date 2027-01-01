# Códigos da Caju

Em Menu → Só administrador → Códigos secretos, o único administrador do sistema pode revelar o código da Personalidade Radical. Se houver vários administradores, defina DONO_DOS_CODIGOS na API com o e-mail de um deles. Sem correspondência, ninguém pode revelar o código.

A primeira revelação gera 12 bytes aleatórios no servidor e grava o código reutilizável em codigosPrivados/radical. Só compartilhe com quem deseja convidar. Quem receber pode repassá-lo. Operadores com acesso direto ao banco também conseguem lê-lo. Nenhum segredo entra no bundle, nas URLs ou nas preferências.

POST /api/eu/codigos aceita revelar, consultar, ativar ou remover. A API limita consultas e ativações a 20 por conta a cada 15 minutos. Em Configurações → Códigos, Aplicar código ativa diretamente e mostra o resultado. Remover código restaura o padrão. O administrador deve avisar sobre a linguagem antes de compartilhar. O recurso fica em usuarios/{uid}.recursos.radical. Novos recursos devem ter validação própria na API, especialmente os pagos.

Validação em emuladores locais com contas descartáveis. Administrador revelou, ativou, conferiu a dica e desativou. Conta comum recebeu 403 ao tentar revelar e 400 com código incorreto. Ativação e remoção retornaram 200.

## Voz e imagens da Personalidade Radical

A preferência individual muda as falas no guia, nas dicas, nas análises, no carregamento, nas reações, nas conquistas e nos avisos. O componente Radical.tsx alterna frases por contexto em memória. A ordem recomeça ao recarregar. A provocação é apresentada separadamente dos dados e do histórico, sem alterar cálculos, permissões, textos do usuário ou critérios de dica já vista.

Os quatro PNGs em apps/web/public são as referências visuais para novas poses. Manter pelagem laranja, broto verde, lenço petróleo e medalhão, acrescentando chifres vermelhos. caju-brava para atenção, caju-deboche para provocações internas, caju-aviso para comunicados e caju-trofeu para celebrações.

O envio push consulta a preferência do destinatário por dispositivo com chaves, o que acrescenta uma leitura do usuário por envio. O payload cifrado inclui radical e festa. O worker alterna chamadas enquanto está ativo e preserva os destinos e o corpo original. Inscrições antigas sem chaves recebem o padrão. A tela bloqueada pode mostrar palavrões. Remover o código afeta os próximos envios, sem cancelar mensagens já enviadas.

Validação local no Edge em 390 × 844 e 1366 × 768 no Início, Conquistas e Novidades. Eventos push simulados no service worker local para festa, movimento e teste padrão, sem entrega externa.
