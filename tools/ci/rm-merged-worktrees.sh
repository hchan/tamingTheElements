#!/bin/sh
# Remove clean, branch-merged (or 0 ahead of main) .claude/worktrees/agent-* worktrees (never forced). Prints each removal.
# A locked worktree is reclaimable too when no file changed in the last LOCK_LIVE_MIN (default 30) minutes: the lock owner
# is usually the long-lived coordinator pid. Dirty or unmerged worktrees are never touched.
# Dry run by default (prints "would remove"); pass --apply to remove (the disk guard does).
# Usage: rm-merged-worktrees.sh [--apply] [repo-path]   (default: the repo this script lives in)
APPLY=
if [ "${1:-}" = "--apply" ]; then APPLY=1; shift; fi
[ -n "${DISK_GUARD_DRY_RUN:-}" ] && APPLY=  # DISK_GUARD_DRY_RUN forces a dry run
REPO=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
cd "$REPO" || exit 1
# Thin wrapper: when the repo has the prune tool (tools/dev/worktree-prune.ts, never forced, skips active worktrees) and its
# dependencies, it does the removal for every merged clean unlocked worktree under .claude/worktrees; the loop below then only
# handles the locked-but-idle ones the tool skips. Without the tool the loop below is the whole job (old behaviour).
ONLY_LOCKED=
if [ -f tools/dev/worktree-prune.ts ] && [ -x node_modules/.bin/tsx ] && command -v corepack >/dev/null 2>&1; then
  if [ -n "$APPLY" ]; then
    corepack pnpm --dir "$REPO" worktree:prune --apply --salvage --max 40 --min-age 120 && ONLY_LOCKED=1
  else
    corepack pnpm --dir "$REPO" worktree:prune && ONLY_LOCKED=1
  fi
fi
git worktree list --porcelain | awk '
  /^worktree /{p=substr($0,10)} /^branch /{b=$2} /^locked/{l=1}
  /^$/{ if (b != "") print b "\t" p "\t" l; p=""; b=""; l=0 }
  END{ if (b != "") print b "\t" p "\t" l }' |
while IFS="$(printf '\t')" read -r b p l; do
  case "${p%/*}" in */.claude/worktrees) ;; *) continue;; esac
  case "${p##*/}" in agent-*) ;; *) continue;; esac
  [ -z "$ONLY_LOCKED" ] || [ "$l" = 1 ] || continue
  br=${b#refs/heads/}
  git merge-base --is-ancestor "$br" main 2>/dev/null || continue
  [ -z "$(git -C "$p" status --porcelain 2>/dev/null)" ] || continue
  if [ "$l" = 1 ]; then
    [ -z "$(find "$p" -not -path '*/node_modules/*' -not -path '*/.git/*' -mmin -"${LOCK_LIVE_MIN:-30}" -print -quit 2>/dev/null)" ] || continue
    [ -n "$APPLY" ] || { echo "would remove $p"; continue; }
    git worktree unlock "$p" 2>/dev/null || continue
  fi
  if [ -z "$APPLY" ]; then echo "would remove $p"; continue; fi
  git worktree remove "$p" 2>/dev/null && echo "removed $p"
done
exit 0
