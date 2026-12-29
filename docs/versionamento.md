# Versões e novidades da Caju

A v1.0.0 abre o histórico oficial e reúne destaques já disponíveis. As fases de planejamento continuam independentes das versões. A data em cada entrada é a prevista para a publicação. Confirme no dia do envio.

## Como publicar

1. Revise os commits desde a última tag e as alterações locais. Atualize a documentação técnica das áreas afetadas.
2. Acrescente uma entrada no começo de `apps/web/src/releases.json`. Preserve as anteriores. Use data AAAA-MM-DD, título curto, listas de novidades, melhorias e correções e uma ação com texto e rota interna acessível. Listas vazias ficam ocultas. Escreva para quem usa o aplicativo, sem dados privados. Para mudanças internas use uma descrição do benefício real.
3. Aumente o último número para correções (1.0.1), o segundo para recursos compatíveis (1.1.0) ou o primeiro para incompatibilidades (2.0.0). Zere os números à direita. Uma publicação pode agrupar vários commits.
4. Com Node 24 e dependências instaladas, execute na raiz, nesta ordem.

```sh
node scripts/versao.mjs
npm --prefix apps/api run contrato
npm --prefix apps/web run contrato
node scripts/versao.mjs --check --notes
npm --prefix apps/api run typecheck
npm --prefix apps/web run build
git diff --check
```

5. Confira no celular e desktop com emuladores locais. Verifique o aviso no Início, dispensa, indicação no Menu, leitura, histórico e ação. Para validar atualização, sirva dois builds consecutivos na mesma origem local e confirme que cancelar preserva o formulário aberto.
6. Inclua VERSION, CHANGELOG.md, pacotes, locks, versão da API, contrato e tipos no commit junto com as mudanças. Só envie quando solicitado. Um push para main com alteração de VERSION aciona o workflow release.yml. Ele confere os arquivos e cria a tag vX.Y.Z e a release no commit recebido. Requer GitHub Actions com permissão de escrita em contents. Confira Actions e a implantação separadamente. Em falha transitória reexecute o job. Nunca mova uma tag publicada. Alterações isoladas no projeto Android, nos workflows ou na associação do domínio validam a compilação sem publicar uma versão.

## Decisões da v1.0.0

A versão vem do primeiro registro do histórico embutido no frontend. O script sincroniza os arquivos derivados. A API expõe sua versão na saúde. Chamados novos guardam versaoApp informada pelo cliente, opcional para manter compatibilidade. O campo versao do chamado segue controlando respostas concorrentes.

O aviso ocupa espaço no Início sem cobrir o saldo. A dispensa e a leitura são locais por usuário, navegador e versão. Abrir Novidades marca a leitura. Limpar o armazenamento ou trocar de dispositivo pode repetir o aviso. Sem persistência disponível, a marca vale só na página atual. Não há consultas ao Firestore para ler as notas.

A Caju com megafone identifica anúncios de versão. Preserve o broto, o lenço verde e a silhueta do original transparente em [caju-novidades-v1.png](caju/originais/caju-novidades-v1.png). A interface usa a cópia de 320 px em apps/web/public/caju-novidades.png pela expressão novidades.

O PWA verifica atualizações ao registrar o service worker e a cada hora com a aba visível e online. Com atualização pendente, Início, Menu e Novidades oferecem atualização manual. Apenas a aba que confirmou pede recarga. Salve rascunhos antes de confirmar.

## APK nas releases

O workflow release.yml chama android.yml no mesmo commit. Com CAJU_STORE_BASE64 e CAJU_PASSWORD, gera e valida o certificado, o pacote e a versão. O artefato Caju-Android contém Caju-X.Y.Z.apk e o arquivo .sha256. Não é preciso enviar binários ao Git. A execução manual de APK Android apenas gera o artefato.

Quando VERSION muda na main, o job publicar confere o checksum e publica os dois anexos com as notas da versão. Depois baixa os anexos e compara os bytes com o APK gerado. Uma reexecução não substitui anexos publicados nem move tags. Em caso de rascunho ou divergência, confira a release e o commit antes de tentar novamente.
