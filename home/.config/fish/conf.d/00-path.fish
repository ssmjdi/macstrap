# Puts everything macstrap installs on PATH. The 00 makes it load before the files that need it.
if test -x /opt/homebrew/bin/brew
    /opt/homebrew/bin/brew shellenv fish | source
end
fish_add_path --global --move ~/.local/bin ~/.opencode/bin
if command -q mise
    if status is-interactive
        mise activate fish | source
    else
        mise activate fish --shims | source
    end
end
