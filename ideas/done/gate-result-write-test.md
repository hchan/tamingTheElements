---
status: done
added: 2026-12-02
---
# Direct test for writeGateResult

## Problem
`writeGateResult` (tools/ci/gate-result.ts) writes `.scratch/gate-result.json`, which the coordinator reads to queue a branch. It is only covered indirectly through `withGateResult` (exit code and gate name); no test checks that every field round-trips, that a second write replaces the first, or what happens when the directory is unwritable.

## Proposed fix
Add tests/repo/gate-result-write.test.ts calling `writeGateResult(cwd, ...)` with a temp repo under the worktree `.scratch/` (the function takes `cwd`, so the real gate location is never touched). Pin the two silent gaps found while reading as `it.fails` (KNOWN-BUG:gate-result-write-silent, KNOWN-BUG:gate-result-no-red-detail).

## Test
tests/repo/gate-result-write.test.ts: green and red round-trip of all six fields, replace-on-second-write with no leftover temp files, unwritable `.scratch` leaves no file and does not throw (current behaviour) plus an `it.fails` for surfacing it. Mutation: dropping a field in `buildGateResult` makes the round-trip case fail.
