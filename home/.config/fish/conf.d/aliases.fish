status is-interactive; or return

if command -q eza
    alias ls eza
    # The same as oh-my-zsh's `ls -lah` and `ls -lh`. eza always shows readable sizes.
    alias l 'eza --long --all --all --group'
    alias ll 'eza --long --group'
end

if command -q bat
    alias cat 'bat --paging=never'
end

# Adds `z` to jump to a folder you've visited, and `zi` to pick one.
if command -q zoxide
    zoxide init fish | source
end

# Ctrl+R searches history, and Ctrl+T finds files.
if command -q fzf
    fzf --fish | source
end

alias mkdirp 'mkdir -p'
