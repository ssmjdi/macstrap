function get_default_branch --description 'Print the default branch of origin, or of the first remote'
    set -l remotes (git remote)
    set -l remote $remotes[1]
    contains origin $remotes; and set remote origin
    set -l head (git symbolic-ref --quiet --short refs/remotes/$remote/HEAD); or return
    string replace "$remote/" '' $head
end
