# 1.8.4 · Instalação e validações mobile

## Instalar

1. Transfira Caju-1.8.4.apk para o telefone. Abra o arquivo, autorize a instalação dessa fonte caso solicitado e conclua. Revogue essa permissão após instalar.
2. Abra Finance Board. Use um Android com navegador compatível e atualizado. Se o Android solicitar permissão de notificações, aceite para receber os alertas.
3. Selecione a família desejada. Em Configurações → Avisos da Caju neste aparelho → Configurar avisos, escolha os tipos e o horário de silêncio. Ative, permita notificações no navegador se solicitado e toque em Testar notificação agora.
4. Se o banner não aparecer, confira as permissões do aplicativo, do navegador e do site, o canal de notificações, o modo Não perturbe e as restrições em segundo plano. A aceitação do envio não confirma a exibição do banner.

## Publicação necessária

A versão do APK identifica o pacote Android. A versão da interface depende do site publicado. Publicar a API e a web com os arquivos desta entrega, confirmar a associação do domínio descrita na [1.8.3](android-1.8.3.md) e configurar as variáveis descritas na [1.8.2](avisos-1.8.2.md) são etapas separadas. A publicação não faz parte desta validação local.

## Verificações

- Firebase Auth e Firestore locais com usuários e famílias fictícios. A API aceitou o teste criptografado usando chaves descartáveis e destino simulado. Duas respostas próximas a um chamado reservaram um único envio. O silêncio bloqueou o evento e permitiu o teste manual. Em uma família com dois usuários, a inscrição foi recusada enquanto o acesso estava pendente. Após a liberação, dois lançamentos próximos reservaram apenas um envio para o outro membro.
- Interface em navegador local em 390 e 1366 px. Cadastro, teste e desativação simulados. Os destinos de lembretes, movimentações e suporte foram abertos localmente. O sino fechou com Escape. A navegação de retorno voltou de Cartões ao Início.
- Formulário em área reduzida de 360 × 350 px para simular teclado. Campo focado dentro da área visível e sem rolagem horizontal. O alerta de desconexão apareceu e desapareceu na reconexão. As gravações não entram na fila offline do React Query. Uma interrupção após o envio exige conferir o histórico antes de repetir.
- Contrato e tipos gerados, TypeScript, build web e assembleDebug/assembleRelease. Verificado o arquivo de associação em dist. O Vite alerta sobre tamanho de pacotes. O APK gerado foi verificado com apksigner (v1, v2 e v3) e o certificado confere com assetlinks.json. O APK usa o código 1008004.
- Não foram executados testes unitários, publicação, consultas à produção ou envio por provedores externos. Recebimento com tela bloqueada, integração do navegador com o domínio, permissão Android 13+ e atualização pelo GitHub Actions exigem validação posterior.

## Instalação Android local

A imagem ARM do Android 8.1 parou na inicialização do serviço de áudio. No Android 11 x86_64 com emulação por software, o ADB instalou um pacote de referência com a mesma chave e código 1008003 e atualizou para 1008004 sem desinstalar. Na variante local, a atividade intermediária voltava à tela inicial. A flag FLAG_ACTIVITY_NEW_TASK eliminou a reinicialização do Browser Helper e o navegador recebeu http://localhost:5173/. Recompilamos e reinstalamos a versão assinada. O SHA-256 do base.apk instalado coincide com o arquivo de entrega.

`F400BE43A14968FFA484856644B888DC8D3426A9F293A1B0A3D0CA506F310021`

A imagem local dispõe do WebView Shell 83, sem Chrome ou provedor de TWA. A validação de abertura usou exclusivamente a variante local. O APK de instalação aponta ao domínio real e foi instalado sem navegar nele.

O build web local foi servido em 127.0.0.1:5174 com adb reverse tcp:5173 tcp:5174. O WebView Shell 83 rejeitou uma instrução JavaScript. Após ajustar o alvo da compilação Vite, a variante de desenvolvimento abriu a tela de login. O estilo ficou parcial nesse navegador antigo e o Android virtual mostrou alertas de lentidão da interface do sistema. Não validamos a TWA em tela cheia nesse ambiente. O navegador moderno no computador carregou o login, ativou o service worker e recebeu o JSON de associação local. Use navegador atualizado no telefone.
