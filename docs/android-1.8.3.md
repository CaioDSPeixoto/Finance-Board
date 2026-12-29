# 1.8.3 · Android

Projeto TWA com Android Browser Helper. Pacote br.com.financeboard.caju, Android 6 ou superior, SDK de compilação 36, destino 35. Instale um navegador atualizado compatível com TWA. A versão release abre https://finance-board-weld.vercel.app/ e usa as contas e dados do site. O APK não contém a API ou dados financeiros. A variante debug usa sufixo .local e http://localhost:5173/ via adb reverse tcp:5173 tcp:5173.

## Compilação e assinatura

Use JDK 21, Gradle 8.11.1 e Android SDK com platforms;android-36 e build-tools;35.0.0. Na raiz execute `gradle -p android assembleRelease` e depois `./android/assinar.ps1` no Windows. A saída está em android/build/outputs/apk/release. VERSION determina versionName e o código numérico (major × 1000000 + minor × 1000 + patch). Atualizações precisam do mesmo pacote e certificado.

A chave PKCS12 está fora do Git em %USERPROFILE%\.android\Caju\caju.p12, alias caju. senha.dpapi é vinculada à conta e ao Windows atuais. Faça backup seguro da chave e da senha recuperável em um cofre antes de trocar de computador. Nunca publique esses arquivos. Na automação, configure os secrets CAJU_STORE_BASE64 (PKCS12 em base64) e CAJU_PASSWORD no GitHub. O workflow android.yml compila na main e assina novas compilações com esses segredos. Sem eles, a execução falha antes da publicação. O workflow de release baixa o APK e o SHA-256 da própria execução. A pasta downloads permanece como histórico da 1.8.4. Não envia à Play Store.

## Vínculo do domínio

O frontend deve publicar /.well-known/assetlinks.json em HTTPS, com HTTP 200, JSON e sem redirecionamento. O certificado público precisa coincidir com o APK instalado. Com o Google Play App Signing, inclua também a impressão do certificado da loja. Antes da validação pelo navegador pode aparecer a barra de endereço. Sem publicação da API e do site, instalar o APK não ativa recursos pendentes. O aplicativo solicita a permissão Android 13+ uma vez. A ativação no site é separada. A entrega de avisos depende do navegador e do sistema.
