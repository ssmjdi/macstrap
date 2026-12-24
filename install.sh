#!/bin/bash
# Sets up a new Mac:
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/OWNER/macstrap/main/install.sh)"
#
# This only installs mise and downloads macstrap. bin/macstrap does the rest.
set -euo pipefail

REPO="OWNER/macstrap"

fail() {
  echo "macstrap: $1" >&2
  exit 1
}

main() {
  [[ "$(uname -sm)" == "Darwin arm64" ]] || fail "this only supports Macs with Apple silicon"

  # macstrap logs its own runs next to this.
  local log="$HOME/Library/Logs/macstrap/bootstrap.log"
  mkdir -p "${log%/*}"
  echo "[$(date '+%F %T')] install.sh $*" >>"$log"

  local dir
  if [[ -f "${BASH_SOURCE[0]:-}" ]]; then
    dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" # Run from a checkout, so use that checkout.
  else
    dir="${MACSTRAP_DIR:-$HOME/.macstrap}"
    # Once macstrap has made this a git checkout, it updates itself.
    if [[ ! -d "$dir/.git" ]]; then
      [[ "$REPO" != OWNER/* ]] || fail "set REPO in install.sh to the GitHub repository first"
      echo "Downloading macstrap to $dir"
      mkdir -p "$dir"
      { curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar -xz --strip-components 1 -C "$dir"; } 2>&1 | tee -a "$log"
      echo "$REPO" >"$dir/.repo"
    fi
  fi

  if [[ ! -x "$HOME/.local/bin/mise" ]]; then
    echo "Installing mise"
    { curl -fsSL https://mise.run | MISE_INSTALL_HELP=0 sh; } 2>&1 | tee -a "$log"
  fi

  mkdir -p "$HOME/.local/bin"
  ln -sfn "$dir/bin/macstrap" "$HOME/.local/bin/macstrap"

  # With `curl ... | bash`, stdin is this script, so give macstrap the terminal instead.
  if [[ ! -t 0 && -t 1 ]]; then
    exec "$dir/bin/macstrap" "$@" <&1
  fi
  exec "$dir/bin/macstrap" "$@"
}

main "$@"
