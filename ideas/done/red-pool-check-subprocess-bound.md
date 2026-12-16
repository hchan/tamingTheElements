---
status: done
added: 2026-12-15
priority: high
---

# Red: pool-check queuedDoneIndex subprocess bound

tests/repo/pool-check-next-batched.test.ts failed on main (`expected 8 to be less than or equal to 6`) after pool-check-held-done-false-positive and
pool-check-held-done-hero-silhouette added `branchDuplicatesMain` (log + cherry + whole-history grep) and `branchDoneIsStale` (merge-base + 2 cat-file)
before the single `show` in `branchIsFalseDone`. Fix: `show main:ideas/brainstorm/<slug>.md` first; the duplicate and stale checks run only
when the idea is still open in brainstorm on main (the only case they were added for). Test bound unchanged.

Known gap: an idea open only in ideas/in-progress on main no longer gets the duplicate/stale check.
