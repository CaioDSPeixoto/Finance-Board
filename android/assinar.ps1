$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:USERPROFILE '.android\Caju'
$chave = Join-Path $dir 'caju.p12'
$senha = Get-Content (Join-Path $dir 'senha.dpapi') | ConvertTo-SecureString
$versao = (Get-Content (Join-Path $PSScriptRoot '../VERSION') -Raw).Trim()
$entrada = Join-Path $PSScriptRoot 'build/outputs/apk/release/Caju-release-unsigned.apk'
$saida = Join-Path $PSScriptRoot "build/outputs/apk/release/Caju-$versao.apk"
$assinador = Join-Path $env:ANDROID_HOME 'build-tools/35.0.0/apksigner.bat'
try {
  $env:CAJU_PASSWORD = [System.Net.NetworkCredential]::new('caju',$senha).Password
  & $assinador sign --ks $chave --ks-key-alias caju --ks-pass env:CAJU_PASSWORD --out $saida $entrada
  if ($LASTEXITCODE) { throw 'Falha ao assinar' }
  $cert = & $assinador verify --verbose --print-certs $saida
  if ($LASTEXITCODE) { throw 'Falha ao verificar' }
  $links = Get-Content (Join-Path $PSScriptRoot '../apps/web/public/.well-known/assetlinks.json') -Raw | ConvertFrom-Json
  $esperada = ($links[0].target.sha256_cert_fingerprints[0]).Replace(':','')
  if (!($cert -match "SHA-256 digest: $esperada")) { throw 'Certificado diferente de assetlinks.json' }
  $cert
  Get-FileHash $saida
} finally {
  Remove-Item Env:CAJU_PASSWORD -ErrorAction SilentlyContinue
}
