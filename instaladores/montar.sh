#!/usr/bin/env bash
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Monta em dist/ os arquivos do release: o zip da extensão (do último commit) e os
# instaladores com a versão e o SHA-256 gravados.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

versao="$(git show HEAD:caixa-apostas-extension/manifest.json | sed -n 's/.*"version": "\([0-9.]*\)".*/\1/p')"
[ -n "$versao" ] || { echo 'versão não encontrada no manifest.json' >&2; exit 1; }
rm -rf dist
mkdir dist
zip="dist/caixa-apostas-$versao.zip"
git archive --format=zip -o "$zip" HEAD caixa-apostas-extension LICENSE
sha="$(sha256sum "$zip" | cut -d' ' -f1)"

gravar() { sed -e "s/@VERSAO@/$versao/g" -e "s/@SHA256@/$sha/g" "instaladores/$1"; }
for f in instalar.sh desinstalar.sh; do gravar "$f" > "dist/$f"; chmod +x "dist/$f"; done
# No Windows: CRLF, e BOM no .ps1 para o PowerShell 5.1 ler os acentos.
for f in instalar.bat desinstalar.bat; do gravar "$f" | sed 's/$/\r/' > "dist/$f"; done
{ printf '\357\273\277'; gravar instalar.ps1 | sed 's/$/\r/'; } > dist/instalar.ps1
(cd dist && sha256sum -- *)
