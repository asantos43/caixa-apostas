#!/usr/bin/env bash
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

# Remove a pasta da extensão Apostas CAIXA criada pelo instalar.sh.
# Uso: bash desinstalar.sh [--sim]     (--sim: não pergunta)
set -euo pipefail

BASE="$HOME/extensoes-chrome"
DESTINO="$BASE/caixa-apostas-extension"

erro() { echo "ERRO: $*" >&2; exit 1; }

main() {
  local resposta=''
  case "${1:-}" in
    '') ;;
    --sim) resposta=s ;;
    *) erro "opção desconhecida: $1" ;;
  esac
  if [ ! -e "$DESTINO" ] && [ ! -L "$DESTINO" ]; then
    echo "Nada a remover: não existe $DESTINO"
    return
  fi
  if [ -L "$DESTINO" ] || ! grep -q '"name": "Apostas CAIXA' "$DESTINO/manifest.json" 2>/dev/null; then
    erro "$DESTINO não parece ser a extensão. Nada foi apagado."
  fi

  if [ -z "$resposta" ]; then
    echo "Esta pasta será apagada: $DESTINO"
    # Lê do terminal mesmo em "curl ... | bash".
    { printf 'Continuar? [s/N] ' > /dev/tty && read -r resposta < /dev/tty; } 2>/dev/null \
      || erro 'sem terminal para confirmar. Use --sim. Nada foi apagado.'
  fi
  case "$resposta" in
    s|S|sim|Sim|SIM) ;;
    *) echo 'Cancelado. Nada foi apagado.'; return ;;
  esac

  rm -rf "$DESTINO"
  rmdir "$BASE" 2>/dev/null || true   # só sai se estiver vazia
  echo 'Pasta removida.'
  echo 'Falta no Chrome: abra chrome://extensions e clique em "Remover" no cartão "Apostas CAIXA".'
  echo 'Isso também apaga os textos guardados no painel. O carrinho no site não muda.'
}

main "$@"
