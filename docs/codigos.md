# Códigos da Caju

Em Configurações → Códigos, o único administrador do sistema pode revelar o código da Personalidade Radical. Se houver vários administradores, defina DONO_DOS_CODIGOS na API com o e-mail de um deles. Sem correspondência, ninguém pode revelar o código.

A primeira revelação gera 12 bytes aleatórios no servidor e grava o código reutilizável em codigosPrivados/radical. Só compartilhe com quem deseja convidar. Quem receber pode repassá-lo. Operadores com acesso direto ao banco também conseguem lê-lo. Nenhum segredo entra no bundle, nas URLs ou nas preferências.

POST /api/eu/codigos aceita revelar, consultar, ativar ou remover. A API limita consultas e ativações a 20 por conta a cada 15 minutos. A interface mostra uma prévia antes de ativar. Voltar ao normal desativa apenas na própria conta. O recurso fica em usuarios/{uid}.recursos.radical e só altera as dicas internas. Novos recursos devem ter validação própria na API, especialmente os pagos.

Validação em emuladores locais com contas descartáveis. Administrador revelou, ativou, conferiu a dica e desativou. Conta comum recebeu 403 ao tentar revelar e 400 com código incorreto. Ativação e remoção retornaram 200.
