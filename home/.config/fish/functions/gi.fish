function gi --description 'Print a .gitignore for the given languages and tools, such as: gi node macos'
    curl -fsSL https://www.toptal.com/developers/gitignore/api/(string join , $argv)
end
