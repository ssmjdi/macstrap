function gdv --description 'Show git diff in vim, ignoring whitespace'
    git diff --ignore-all-space $argv | vim -R -
end
