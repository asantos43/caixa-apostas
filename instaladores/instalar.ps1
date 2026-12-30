# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Instala, atualiza ou remove a extensão Apostas CAIXA no Windows.
# É chamado pelo instalar.bat e pelo desinstalar.bat.
param(
  [string]$Origem = $PSScriptRoot,   # pasta onde procurar o zip
  [switch]$Desinstalar,
  [switch]$Sim,                      # não pergunta antes de remover
  [switch]$SemAbrir                  # não abre o Chrome no fim
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Versao = '@VERSAO@'
$Sha256 = '@SHA256@'
$Zip = "caixa-apostas-$Versao.zip"
$Url = "https://github.com/asantos43/caixa-apostas/releases/download/v$Versao"
if ($env:CAIXA_APOSTAS_URL) { $Url = $env:CAIXA_APOSTAS_URL }
$Base = Join-Path $env:USERPROFILE 'extensoes-chrome'
$Destino = Join-Path $Base 'caixa-apostas-extension'

function Test-Extensao($pasta) {
  $item = Get-Item -LiteralPath $pasta -Force -ErrorAction SilentlyContinue
  if (-not $item -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return $false }
  $manifesto = Join-Path $pasta 'manifest.json'
  if (-not (Test-Path -LiteralPath $manifesto)) { return $false }
  return [bool](Select-String -LiteralPath $manifesto -SimpleMatch '"name": "Apostas CAIXA' -Quiet)
}

function Remove-Instalacao {
  if (-not (Test-Path -LiteralPath $Destino)) {
    Write-Host "Nada a remover: não existe $Destino"
    return
  }
  if (-not (Test-Extensao $Destino)) { throw "$Destino não parece ser a extensão. Nada foi apagado." }
  if (-not $Sim) {
    Write-Host "Esta pasta será apagada: $Destino"
    if ((Read-Host 'Continuar? [s/N]') -notin 's', 'sim') {
      Write-Host 'Cancelado. Nada foi apagado.'
      return
    }
  }
  Remove-Item -LiteralPath $Destino -Recurse -Force
  if (-not (Get-ChildItem -LiteralPath $Base -Force)) { Remove-Item -LiteralPath $Base -Force }
  Write-Host 'Pasta removida.'
  Write-Host 'Falta no Chrome: abra chrome://extensions e clique em "Remover" no cartão "Apostas CAIXA".'
  Write-Host 'Isso também apaga os textos guardados no painel. O carrinho no site não muda.'
}

function Install-Extensao {
  $atualizacao = Test-Path -LiteralPath $Destino
  if ($atualizacao -and -not (Test-Extensao $Destino)) {
    throw "Já existe outra coisa em $Destino. Nada foi alterado."
  }
  New-Item -ItemType Directory -Force -Path $Base | Out-Null
  $tmp = Join-Path $Base ('.caixa-apostas.' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp | Out-Null
  $anterior = Join-Path $tmp 'anterior'
  try {
    $arquivo = Join-Path $tmp $Zip
    $local = if ($Origem) { Join-Path $Origem $Zip }
    if ($local -and (Test-Path -LiteralPath $local)) {
      Write-Host "Usando $local"
      Copy-Item -LiteralPath $local -Destination $arquivo
    } else {
      Write-Host "Baixando $Zip..."
      [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
      try { Invoke-WebRequest -UseBasicParsing -Uri "$Url/$Zip" -OutFile $arquivo }
      catch { throw "Não consegui baixar a extensão. Nada foi alterado. ($($_.Exception.Message))" }
    }
    if ((Get-FileHash -LiteralPath $arquivo -Algorithm SHA256).Hash -ne $Sha256) {
      throw 'O zip não confere com o SHA-256 desta versão. Nada foi alterado.'
    }
    $nova = Join-Path $tmp 'nova'
    Expand-Archive -LiteralPath $arquivo -DestinationPath $nova
    $nova = Join-Path $nova 'caixa-apostas-extension'
    if (-not (Test-Extensao $nova)) { throw 'O zip não tem a extensão. Nada foi alterado.' }
    if ($atualizacao) { Move-Item -LiteralPath $Destino -Destination $anterior }
    Move-Item -LiteralPath $nova -Destination $Destino
  } finally {
    # Se a troca ficou no meio, devolve a versão anterior antes de limpar.
    if ((Test-Path -LiteralPath $anterior) -and -not (Test-Path -LiteralPath $Destino)) {
      Move-Item -LiteralPath $anterior -Destination $Destino
    }
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }

  Write-Host ''
  Write-Host "Apostas CAIXA $Versao está em:"
  Write-Host "  $Destino"
  Write-Host ''
  Write-Host 'Falta no Chrome:'
  Write-Host '  1. Abra chrome://extensions (digite na barra de endereço).'
  if ($atualizacao) {
    Write-Host '  2. Clique no botão de recarregar do cartão "Apostas CAIXA" e recarregue a aba da CAIXA.'
    Write-Host '     Se o cartão não estiver lá, siga os passos abaixo.'
  }
  Write-Host '  - Ligue o "Modo do desenvolvedor", no canto superior direito.'
  Write-Host '  - Clique em "Carregar sem compactação" e escolha a pasta acima.'
  Write-Host ''
  Write-Host 'Não apague essa pasta: o Chrome carrega a extensão dela.'
  if (-not $SemAbrir) { Start-Process chrome -ErrorAction SilentlyContinue }
}

try {
  if ($Desinstalar) { Remove-Instalacao } else { Install-Extensao }
} catch {
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
