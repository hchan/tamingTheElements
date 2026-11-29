#!/bin/sh
# Remove clean, unlocked, branch-merged .claude/worktrees/agent-* worktrees (never forced). Prints each removal.
# Usage: rm-merged-worktrees.sh [repo-path]   (default: the repo this script lives in)
REPO=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
cd "$REPO" || exit 1
git worktree list --porcelain | awk '
  /^worktree /{p=substr($0,10)} /^branch /{b=$2} /^locked/{l=1}
  /^$/{ if (!l && b != "") print b "\t" p; p=""; b=""; l=0 }
  END{ if (!l && b != "") print b "\t" p }' |
while IFS="$(printf '\t')" read -r b p; do
  case "${p%/*}" in */.claude/worktrees) ;; *) continue;; esac
  case "${p##*/}" in agent-*) ;; *) continue;; esac
  br=${b#refs/heads/}
  git merge-base --is-ancestor "$br" main 2>/dev/null || continue
  [ -z "$(git -C "$p" status --porcelain 2>/dev/null)" ] || continue
  git worktree remove "$p" 2>/dev/null && echo "removed $p"
done
exit 0
