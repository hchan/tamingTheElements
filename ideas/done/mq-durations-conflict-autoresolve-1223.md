---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: process
---
# merge:queue auto-resolves a durations-only main-merge conflict

Measured 2026-12-23: rows were refused rc=8 ("auto-rebase failed and merging main in its worktree conflicts in: tools/ci/e2e-durations.json; resolve by hand"). The fix was always the same by hand: `git merge main`, take main's side of the generated file, commit, `pnpm e2e:durations -- --sync-src --write`, commit. When that file is the only conflict, `ensureForkFresh` now does it (tools/ci/merge-queue-durations.ts); any other conflicted file keeps the old refusal.

## Outcome

Shipped: ensureForkFresh redoes the main merge with main side of the durations file plus a srcTests sync when that file is the only conflict. Test: tests/repo/merge-queue-durations-conflict-autoresolve.test.ts.
