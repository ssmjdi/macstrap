# Puts everything macstrap installs on PATH when zsh is used instead of fish.
[ -x /opt/homebrew/bin/brew ] && eval "$(/opt/homebrew/bin/brew shellenv zsh)"
export PATH="$HOME/.local/bin:$HOME/.opencode/bin:$PATH"
eval "$(mise activate zsh --shims)"
