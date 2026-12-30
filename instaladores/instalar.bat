@echo off
rem This Source Code Form is subject to the terms of the Mozilla Public
rem License, v. 2.0. If a copy of the MPL was not distributed with this
rem file, You can obtain one at https://mozilla.org/MPL/2.0/.
rem
rem Instala ou atualiza a extensao Apostas CAIXA. Chama o instalar.ps1 com a execucao de scripts
rem liberada so para este processo; a configuracao do computador nao muda.
setlocal DisableDelayedExpansion
set "VERSAO=@VERSAO@"
set "URL=https://github.com/asantos43/caixa-apostas/releases/download/v%VERSAO%"
if defined CAIXA_APOSTAS_URL set "URL=%CAIXA_APOSTAS_URL%"
rem Limpa um valor herdado do PowerShell 7, que atrapalha o Windows PowerShell.
set "PSModulePath="
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "BAIXADO="

rem Usa o instalar.ps1 ao lado so se for desta versao; senao, baixa.
set "SCRIPT=%~dp0instalar.ps1"
if not exist "%SCRIPT%" goto baixar
findstr /l /c:"Versao = '%VERSAO%'" "%SCRIPT%" >nul 2>&1
if not errorlevel 1 goto executar

:baixar
set "BAIXADO=%TEMP%\caixa-apostas-%RANDOM%%RANDOM%.ps1"
set "SCRIPT=%BAIXADO%"
echo Baixando instalar.ps1...
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12; try { Invoke-WebRequest -UseBasicParsing -Uri ($env:URL + '/instalar.ps1') -OutFile $env:BAIXADO } catch { Write-Host $_.Exception.Message; exit 1 }"
if not errorlevel 1 goto executar
echo ERRO: nao consegui baixar o instalar.ps1. Nada foi alterado.
set "CODIGO=1"
goto fim

:executar
"%PS%" -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Origem "%~dp0." %*
set "CODIGO=%ERRORLEVEL%"

:fim
if defined BAIXADO del "%BAIXADO%" >nul 2>&1
if not defined CAIXA_APOSTAS_SEM_PAUSA pause
exit /b %CODIGO%
