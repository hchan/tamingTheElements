---
status: done
added: 2026-11-30
sim: no
size: S
---

# base-check-fix-rebase-committed-worktree

## Problem
`pnpm base:check --fix` exits 9 when the worktree already has its own commit and main has moved on, and tells the builder to "rebase by hand". A clean, committed worktree that is merely behind main can be rebased automatically.

## Evidence
- tools/ci/base-check.ts:36 `canReset` allows a reset only for `v.kind === 'behind' && !dirty`; a worktree with own commits is "diverged" and falls to the message at base-check.ts:56 ("not reset: worktree dirty or has own commits; rebase by hand") and `finish(EXIT_BASE_STALE)` (EXIT_BASE_STALE = 9, line 11, finish at :66).

## Proposed fix
In `--fix`, when the tree is clean and the verdict is diverged (ahead and behind), run `git rebase main`; on conflict run `git rebase --abort`, print the conflicting files and exit 9. Refuse (exit 9, unchanged message) only when dirty or conflicting. Add a pure `canRebase(v, dirty)` beside `canReset`.

## Test that fails without it
Unit test in the base-check tests: `canRebase({kind:'diverged'}, false)` is true, `canRebase(diverged, true)` is false (the function does not exist today). Optionally a temp-repo test where a committed clean branch ends up on top of main after `--fix`.
