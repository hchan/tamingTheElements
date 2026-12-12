---
status: done
priority: medium
added: 2026-12-12
---

# tests/repo/ideas-stale moveToBrainstorm tests flake when run with the other ideas tests

## Problem

The two `moveToBrainstorm (apply step)` tests built their temp repo with `mkdtempSync(join(resolve('.scratch'), ...))`. That throws ENOENT when the gitignored `.scratch/` does not exist yet (fresh clone or worktree). Whether it exists depends on whether another test file in the parallel run created it first, so the group failed sometimes and the file alone passed.

## Proposed fix

Use the repo helper `scratchDir` (tests/repo/helpers/scratch-root.ts), which creates `.scratch/` on demand. Done in tests/repo/ideas-stale.test.ts. No timeout change.

## Test

Repro: delete `.scratch`, run `vitest run tests/repo/ideas-stale.test.ts tests/repo/ideas-folders.test.ts tests/repo/ideas-done.test.ts`. Before: 2/5 and 3/10 failed (ENOENT mkdtemp .../.scratch/idea-move-XXXXXX). After: 0/20.
