#!/bin/sh
# Prep a fresh Agent-tool builder worktree: fast-forward it to local main and link node_modules.
# Usage: sh tools/ci/builder-worktree-prep.sh [worktree-dir]   (default: cwd)
# Claude Code forks agent worktrees from origin/main and installs no deps; no repo hook can change that
# (WorktreeCreate would replace creation wholesale), so briefs call this first.
# Never merges with conflicts: a dirty tree skips the merge, a diverged branch is left alone (ff-only).
set -u
dir=${1:-.}
cd "$dir" || exit 2
top=$(git rev-parse --show-toplevel) || exit 2
common=$(cd "$(git rev-parse --git-common-dir)" && pwd) || exit 2
main_root=$(dirname "$common")
cd "$top" || exit 2

if [ -z "$(git status --porcelain)" ]; then
  if git rev-parse --verify -q main >/dev/null && [ "$(git symbolic-ref -q --short HEAD)" != main ]; then
    if git merge --ff-only main >/dev/null 2>&1; then
      echo "prep: fast-forwarded to main"
    else
      echo "prep: not fast-forwardable to main (diverged); left as is" >&2
    fi
  fi
else
  echo "prep: working tree dirty; skipped merge" >&2
fi

if [ ! -e node_modules ] && [ "$main_root" != "$top" ] && [ -d "$main_root/node_modules" ]; then
  ln -s "$main_root/node_modules" node_modules && echo "prep: linked node_modules"
fi
exit 0
