#!/bin/sh
# Remove clean, branch-merged (or 0 ahead of main) .claude/worktrees/agent-* worktrees (never forced). Prints each removal.
# A locked worktree is reclaimable too when no file changed in the last LOCK_LIVE_MIN (default 30) minutes: the lock owner
# is usually the long-lived coordinator pid. Dirty or unmerged worktrees are never touched.
# Usage: rm-merged-worktrees.sh [repo-path]   (default: the repo this script lives in)
REPO=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
cd "$REPO" || exit 1
git worktree list --porcelain | awk '
  /^worktree /{p=substr($0,10)} /^branch /{b=$2} /^locked/{l=1}
  /^$/{ if (b != "") print b "\t" p "\t" l; p=""; b=""; l=0 }
  END{ if (b != "") print b "\t" p "\t" l }' |
while IFS="$(printf '\t')" read -r b p l; do
  case "${p%/*}" in */.claude/worktrees) ;; *) continue;; esac
  case "${p##*/}" in agent-*) ;; *) continue;; esac
  br=${b#refs/heads/}
  git merge-base --is-ancestor "$br" main 2>/dev/null || continue
  [ -z "$(git -C "$p" status --porcelain 2>/dev/null)" ] || continue
  if [ "$l" = 1 ]; then
    [ -z "$(find "$p" -not -path '*/node_modules/*' -not -path '*/.git/*' -mmin -"${LOCK_LIVE_MIN:-30}" -print -quit 2>/dev/null)" ] || continue
    git worktree unlock "$p" 2>/dev/null || continue
  fi
  git worktree remove "$p" 2>/dev/null && echo "removed $p"
done
exit 0
