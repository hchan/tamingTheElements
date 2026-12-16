---
status: done
added: 2026-12-15
priority: low
---

# coord:tick branch rows show a missing failing-first proof

The tick's branch row only checked that `.scratch/builder-result.txt` exists. `collectAgentBranches` now also reads it and sets
`failingFirstMissing` when it says `failing first: MISSING`; the row then reads `needs look: <branch> (failing first MISSING)` instead of
`ready to merge`. Test: tests/repo/coord-tick-branches-collect.test.ts.
