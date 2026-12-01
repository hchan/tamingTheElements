---
status: done
added: 2026-11-30
sim: no | size: small | blocked-by: none
---
# gate:commit exits 1 after a green run: writeStamp ENOENT on the shared stamp dir

`writeStamp` in `tools/ci/gate-git.ts` (about line 74, inside `newestFirst`) can throw ENOENT and turn an otherwise green `gate:commit` into exit 1.

## Evidence (rearch-s5b-pusher-module builder, 2026-11-30)

- Run 1 of `corepack pnpm gate:commit` in a worktree: every stage ok (lint, typecheck, depcruise, test, test:dom, test:legacy, build, size:check), then `gate:commit: pass in 287 s`, then an uncaught exception:
  `Error: ENOENT: no such file or directory, stat '<common>/.git/tte-gate/commit-7cce80767b6f8dcba6dce399402a9019a5ce1b83.json'`
  at `statSync` <- `newestFirst` (gate-git.ts:74) <- `writeStamp` (gate-git.ts:82) <- `runCommit` (gate.ts:188). Process exit 1 (ELIFECYCLE).
- A rerun on the same tree then reported `stamp hit` (exit 0), so the stamp of run 1 had been written before the throw.

## Suspected cause

`newestFirst` does `readdirSync` then `statSync` on each name. The stamp dir `.git/tte-gate/` is shared by all worktrees; another worktree's `writeStamp` prunes (`unlinkSync` via `pruneList`) files between this process's readdir and stat. Several builders finish gates at the same time, so the window is real. The same readdir-then-stat shape is in `recentCommitStamps`.

## Direction (not done here)

Tolerate ENOENT per file in `newestFirst` (skip the vanished name) and in the `unlinkSync` prune loop; pruning is best effort and must never fail a gate. Add a test that deletes a listed file between readdir and stat (inject the fs functions), failing without the change.
