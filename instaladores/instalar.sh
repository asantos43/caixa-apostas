#!/usr/bin/env bash
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Instala ou atualiza a extensão Apostas CAIXA no Linux e no Mac.
# Uso: bash instalar.sh [--sem-abrir]     (--sem-abrir: não abre o Chrome no fim)
# Usa o zip que estiver ao lado deste arquivo ou baixa o da mesma versão no GitHub.
set -euo pipefail

VERSAO='@VERSAO@'
SHA256='@SHA256@'
ZIP="caixa-apostas-$VERSAO.zip"
URL="${CAIXA_APOSTAS_URL:-https://github.com/asantos43/caixa-apostas/releases/download/v$VERSAO}"
BASE="$HOME/extensoes-chrome"
DESTINO="$BASE/caixa-apostas-extension"
TMP=''

erro() { echo "ERRO: $*" >&2; exit 1; }

# Ao sair, por qualquer motivo: devolve a versão anterior se a troca ficou no meio.
limpar() {
  [ -n "$TMP" ] || return 0
  if [ -d "$TMP/anterior" ] && [ ! -e "$DESTINO" ]; then
    mv "$TMP/anterior" "$DESTINO" || { echo "A versão anterior ficou em: $TMP/anterior" >&2; return 0; }
  fi
  rm -rf "$TMP"
}

e_a_extensao() { [ ! -L "$1" ] && grep -q '"name": "Apostas CAIXA' "$1/manifest.json" 2>/dev/null; }

calcular_sha256() {
  if command -v sha256sum >/dev/null; then sha256sum < "$1" | cut -d' ' -f1
  else shasum -a 256 < "$1" | cut -d' ' -f1; fi
}

baixar() {
  if command -v curl >/dev/null; then curl -fsSL -o "$2" "$1"
  elif command -v wget >/dev/null; then wget -qO "$2" "$1"
  else erro 'instale o curl ou o wget e tente de novo.'; fi
}

abrir_chrome() {
  if [ "$(uname)" = Darwin ]; then open -a 'Google Chrome' 2>/dev/null || true; return; fi
  local c
  for c in google-chrome google-chrome-stable chromium chromium-browser; do
    if command -v "$c" >/dev/null; then nohup "$c" >/dev/null 2>&1 </dev/null & return; fi
  done
}

main() {
  local abrir=1 aqui='' atualizacao=''
  case "${1:-}" in
    '') ;;
    --sem-abrir) abrir='' ;;
    *) erro "opção desconhecida: $1" ;;
  esac
  command -v unzip >/dev/null || erro 'instale o unzip e tente de novo.'
  if [ -e "$DESTINO" ] || [ -L "$DESTINO" ]; then
    e_a_extensao "$DESTINO" || erro "já existe outra coisa em $DESTINO. Nada foi alterado."
    atualizacao=1
  fi

  mkdir -p "$BASE"
  trap limpar EXIT
  trap 'exit 130' INT TERM HUP
  TMP="$(mktemp -d "$BASE/.caixa-apostas.XXXXXX")"

  # Em "curl ... | bash" não há arquivo ao lado: BASH_SOURCE vem vazio.
  if [ -n "${BASH_SOURCE[0]:-}" ]; then aqui="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; fi
  if [ -n "$aqui" ] && [ -f "$aqui/$ZIP" ]; then
    echo "Usando $aqui/$ZIP"
    cp "$aqui/$ZIP" "$TMP/$ZIP"
  else
    echo "Baixando $ZIP..."
    baixar "$URL/$ZIP" "$TMP/$ZIP" || erro 'não consegui baixar a extensão. Nada foi alterado.'
  fi
  [ "$(calcular_sha256 "$TMP/$ZIP")" = "$SHA256" ] || erro 'o zip não confere com o SHA-256 desta versão. Nada foi alterado.'

  unzip -q "$TMP/$ZIP" -d "$TMP/nova" || erro 'não consegui descompactar o zip. Nada foi alterado.'
  e_a_extensao "$TMP/nova/caixa-apostas-extension" || erro 'o zip não tem a extensão. Nada foi alterado.'
  if [ -n "$atualizacao" ]; then mv "$DESTINO" "$TMP/anterior"; fi
  mv "$TMP/nova/caixa-apostas-extension" "$DESTINO"

  echo
  echo "Apostas CAIXA $VERSAO está em:"
  echo "  $DESTINO"
  echo
  echo 'Falta no Chrome:'
  echo '  1. Abra chrome://extensions (digite na barra de endereço).'
  if [ -n "$atualizacao" ]; then
    echo '  2. Clique em ↻ no cartão "Apostas CAIXA" e recarregue a aba da CAIXA.'
    echo '     Se o cartão não estiver lá, siga os passos abaixo.'
  fi
  echo '  - Ligue o "Modo do desenvolvedor", no canto superior direito.'
  echo '  - Clique em "Carregar sem compactação" e escolha a pasta acima.'
  echo
  echo 'Não apague essa pasta: o Chrome carrega a extensão dela.'
  if [ -n "$abrir" ]; then abrir_chrome; fi
}

main "$@"
