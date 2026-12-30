# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Testa os instaladores de dist/ no Windows, numa pasta de usuário temporária com
# espaços e parênteses. Uso: powershell -File tests\instaladores.ps1
$ErrorActionPreference = 'Stop'
$dist = (Resolve-Path (Join-Path $PSScriptRoot '..\dist')).Path
$zip = (Get-ChildItem $dist -Filter 'caixa-apostas-*.zip').Name
$raiz = Join-Path $env:TEMP ('teste caixa (1) ' + [Guid]::NewGuid().ToString('N'))
$env:USERPROFILE = Join-Path $raiz 'casa'
$env:CAIXA_APOSTAS_SEM_PAUSA = '1'
$base = Join-Path $env:USERPROFILE 'extensoes-chrome'
$ext = Join-Path $base 'caixa-apostas-extension'
$soBat = Join-Path $raiz 'so bat'
$ruim = Join-Path $raiz 'zip ruim'
New-Item -ItemType Directory -Force -Path $env:USERPROFILE, $soBat, $ruim | Out-Null

function Conferir($texto, $cond) {
  if ($cond) { Write-Host "ok   $texto" } else { throw "FALHA $texto" }
}
function Rodar($bat, [string[]]$opcoes) {
  & $bat @opcoes | Out-Host
  return $LASTEXITCODE
}
$marca = Join-Path $ext 'marca'
$servidor = $null
try {
  Conferir 'instala com o zip ao lado' ((Rodar "$dist\instalar.bat" '-SemAbrir') -eq 0 -and (Test-Path "$ext\manifest.json"))
  Set-Content $marca 'x'
  New-Item -ItemType Directory "$base\outra" | Out-Null
  Conferir 'atualiza sem deixar arquivos antigos' ((Rodar "$dist\instalar.bat" '-SemAbrir') -eq 0 -and -not (Test-Path $marca))
  Conferir 'não toca em outras pastas' (Test-Path "$base\outra")

  Set-Content $marca 'x'
  Copy-Item "$dist\instalar.bat", "$dist\instalar.ps1" $ruim
  Set-Content "$ruim\$zip" 'lixo'
  Conferir 'recusa zip com SHA-256 errado' ((Rodar "$ruim\instalar.bat" '-SemAbrir') -ne 0 -and (Test-Path $marca))
  Conferir 'sem sobras temporárias' (-not (Get-ChildItem $base -Force -Filter '.caixa-apostas.*'))

  $servidor = Start-Process python -ArgumentList '-m', 'http.server', '8765', '--bind', '127.0.0.1' -WorkingDirectory $dist -PassThru -WindowStyle Hidden
  foreach ($i in 1..50) {
    try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/ | Out-Null; break } catch { Start-Sleep -Milliseconds 200 }
  }
  $env:CAIXA_APOSTAS_URL = 'http://127.0.0.1:8765'
  Copy-Item "$dist\instalar.bat", "$dist\desinstalar.bat" $soBat
  Conferir 'só com o .bat, baixa o resto' ((Rodar "$soBat\instalar.bat" '-SemAbrir') -eq 0 -and -not (Test-Path $marca))
  Set-Content "$soBat\instalar.ps1" "`$Versao = '0.0.1'; exit 7"
  Conferir 'ignora instalar.ps1 de outra versão' ((Rodar "$soBat\instalar.bat" '-SemAbrir') -eq 0)
  Remove-Item "$soBat\instalar.ps1"

  Conferir 'desinstala' ((Rodar "$soBat\desinstalar.bat" '-Sim') -eq 0 -and -not (Test-Path $ext))
  Conferir 'e mantém outras extensões' (Test-Path "$base\outra")
  New-Item -ItemType Directory $ext | Out-Null
  Set-Content "$ext\arquivo" 'meu'
  Conferir 'desinstalar recusa pasta que não é a extensão' ((Rodar "$dist\desinstalar.bat" '-Sim') -ne 0 -and (Test-Path "$ext\arquivo"))
  Conferir 'instalar recusa pasta que não é a extensão' ((Rodar "$dist\instalar.bat" '-SemAbrir') -ne 0 -and (Test-Path "$ext\arquivo"))
  Remove-Item $ext, "$base\outra" -Recurse
  Conferir 'instala de novo' ((Rodar "$dist\instalar.bat" '-SemAbrir') -eq 0)
  Conferir 'a pasta extensoes-chrome sai quando fica vazia' ((Rodar "$dist\desinstalar.bat" '-Sim') -eq 0 -and -not (Test-Path $base))
  Write-Host 'tudo certo'
} finally {
  if ($servidor) { Stop-Process -Id $servidor.Id -ErrorAction SilentlyContinue }
  Remove-Item $raiz -Recurse -Force -ErrorAction SilentlyContinue
}
