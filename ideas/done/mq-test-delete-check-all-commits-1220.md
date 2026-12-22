---
status: done
added: 2026-12-20
size: S
priority: high
sim: no
class: process
---

# Test-deletion refusal should read every branch commit, not only the tip

Measured 2026-12-20 22:00: merge-queue refused e2e-30min-integ-1220 and worktree-agent-ac62df8efd685e53b with rc=9 because the tip was "Merge branch 'main' ...", although earlier commits said demote/drop. Fix: in tools/ci/merge-queue-pure.ts (test-delete refusal near line 383) accept the deletion when any non-merge commit in main..branch says split, delete, remove, drop, move or demote. Test: a pure-function case with a merge-main tip and a 'Drop ...' commit below it; fails today.

## Outcome

`deleteCheckSubject` (tools/ci/merge-queue-pure.ts) now accepts the deletion when any non-merge commit (subject or body) in main..branch says split, delete, remove, drop or move; merge-queue.ts passes all of them. Pinned by tests/repo/merge-queue-deleted-tests.test.ts (merge-main tip over a Drop commit accepted; no word anywhere still refused). "demote" was not added to the word list.
