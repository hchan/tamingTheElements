---
status: done
added: 2026-12-16
priority: high
---

# merge:queue refuses a merge that silently reverts main (rc 20)

Twice on 2026-12-16 a queued branch undid newer work on main (docs-weather-live tests, replay-viewer h1). The rc-9 guard diffs `HEAD...branch` (the branch's own changes), so it cannot see content main has that the result lacks. New guard in tools/ci/merge-queue-revert-guard.ts runs after the merge commit and before any check: refuses (rc 20, main reset) a file the merge deletes that the branch did not delete, a file changed outside the branch's diff, or a file whose result equals the branch's version while main changed it since the merge-base. Additive files, the owed ledger and ideas/ unions are exempt from the last two checks.

Shipped in commit 322e66cb9.
