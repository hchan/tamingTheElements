---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# pool:check --next done-twin match was one-way (checkout only)

## Problem

`pool:check --next` hides a brainstorm idea when a "done twin" exists: the same slug or a whole-segment prefix variant (`hasDoneTwin`, e.g. brainstorm `fix-the-thing-minus-1` vs done `fix-the-thing`). `classedCandidates` fed `hasDoneTwin` only the names in this checkout's `ideas/done/`. The exact-slug checks (`claimDoneReason`, `queuedDoneChecker`) do see main's `ideas/done` and done files on unmerged branches, but only by exact name. So a prefix-variant twin that is done on main (stale checkout) or done on an unmerged branch (builder finished, merge not landed) was still offered as a candidate and could be launched twice.

Investigation: `hasDoneTwin` itself is symmetric (either slug may be the prefix); the gap is the done set it is given, which covered one source (the working tree) instead of three (working tree, main, unmerged branches).

## Fix

In the `--next` path of `tools/ci/pool-check.ts`, the candidate `skip` predicate also runs `hasDoneTwin` against a lazily built set: names under `main:ideas/done/` plus the keys of `queuedDoneIndex` (done on an unmerged branch). Git failures leave the set partial (fail open here; claim time still fails closed).

## Test

`tests/repo/pool-check-next-done-parity.test.ts`: a prefix-variant idea whose done twin is only on an unmerged branch, and one whose twin is only on main with a stale checkout, are both absent from the candidates. Both fail without the fix.

Closed 2026-12-19: shipped in 33cce8780
