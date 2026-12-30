#!/usr/bin/env bash
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Testa os instaladores de dist/ no Linux e no Mac, numa home temporária com espaços.
# Uso: bash instaladores/montar.sh && bash tests/instaladores.sh
set -euo pipefail
dist="$(cd "$(dirname "$0")/../dist" && pwd)"
zip="$(basename "$dist"/caixa-apostas-*.zip)"
raiz="$(mktemp -d)"
servidor=''
trap 'if [ -n "$servidor" ]; then kill "$servidor" 2>/dev/null || true; fi; rm -rf "$raiz"' EXIT
export HOME="$raiz/casa com espaço"
base="$HOME/extensoes-chrome"
ext="$base/caixa-apostas-extension"
mkdir -p "$HOME" "$raiz/so script" "$raiz/zip ruim"

ok() { echo "ok   $1"; }
falhou() { echo "FALHA $1"; exit 1; }
conferir() { local t="$1"; shift; if "$@"; then ok "$t"; else falhou "$t"; fi; }
recusar() { local t="$1"; shift; if "$@" >/dev/null 2>&1; then falhou "$t"; else ok "$t"; fi; }
sem_sobras() { [ -z "$(find "$base" -maxdepth 1 -name '.caixa-apostas.*')" ]; }

bash "$dist/instalar.sh" --sem-abrir >/dev/null
conferir 'instala com o zip ao lado' test -f "$ext/manifest.json"

echo velho > "$ext/arquivo-antigo"
mkdir "$base/outra-extensao"
bash "$dist/instalar.sh" --sem-abrir >/dev/null
conferir 'atualiza sem deixar arquivos antigos' test ! -e "$ext/arquivo-antigo"
conferir 'não toca em outras pastas' test -d "$base/outra-extensao"

echo marca > "$ext/marca"
cp "$dist/instalar.sh" "$raiz/zip ruim/"
echo lixo > "$raiz/zip ruim/$zip"
recusar 'recusa zip com SHA-256 errado' bash "$raiz/zip ruim/instalar.sh" --sem-abrir
conferir 'e mantém a versão anterior' test -f "$ext/marca"
conferir 'sem sobras temporárias' sem_sobras

python3 -m http.server 8765 --bind 127.0.0.1 --directory "$dist" >/dev/null 2>&1 &
servidor=$!
for _ in $(seq 50); do curl -fs -o /dev/null http://127.0.0.1:8765/ && break; sleep 0.2; done
export CAIXA_APOSTAS_URL=http://127.0.0.1:8765
cp "$dist/instalar.sh" "$raiz/so script/"
bash "$raiz/so script/instalar.sh" --sem-abrir >/dev/null
conferir 'baixa o zip quando não está ao lado' test ! -e "$ext/marca"
echo marca > "$ext/marca"
(cd "$raiz" && bash -s -- --sem-abrir < "$dist/instalar.sh" >/dev/null)
conferir 'funciona com curl | bash' test ! -e "$ext/marca"
echo marca > "$ext/marca"
CAIXA_APOSTAS_URL=http://127.0.0.1:8765/nada recusar 'falha no download' bash "$raiz/so script/instalar.sh" --sem-abrir
conferir 'e mantém a versão anterior' test -f "$ext/marca"

bash "$dist/desinstalar.sh" --sim >/dev/null
conferir 'desinstala' test ! -e "$ext"
conferir 'e mantém outras extensões' test -d "$base/outra-extensao"
conferir 'desinstalar de novo não dá erro' bash "$dist/desinstalar.sh" --sim
mkdir "$ext"; echo meu > "$ext/arquivo"
recusar 'desinstalar recusa pasta que não é a extensão' bash "$dist/desinstalar.sh" --sim
recusar 'instalar recusa pasta que não é a extensão' bash "$dist/instalar.sh" --sem-abrir
conferir 'e o arquivo continua lá' test -f "$ext/arquivo"
rm -r "$ext" "$base/outra-extensao"
bash "$dist/instalar.sh" --sem-abrir >/dev/null
bash "$dist/desinstalar.sh" --sim >/dev/null
conferir 'a pasta extensoes-chrome sai quando fica vazia' test ! -e "$base"
echo 'tudo certo'
