---
status: done
added: 2026-12-02
---
# Direct tests for passesOnMain and emitMissedAlarm

## Problem
`passesOnMain` (tools/ci/pc-gate.ts) decides whether a stored red or not-run status "already passes on main"; it was only exercised through `pc-gate status` output. `emitMissedAlarm` (the MISSED line) was only covered through full `tick` runs. A regression that ignores ancestry (a green on a side branch counted) would show up as a false "passes on main" claim.

## Proposed fix
Add direct unit tests with a fake isAncestor and fake Deps (no code change in tools/ci).

## Test
tests/repo/pc-gate-passes-on-main.test.ts: green on HEAD, on an ancestor, on a non-ancestor (no claim), pass state, undefined head, undefined isAncestor, null/equal/missing sha, throwing isAncestor; emitMissedAlarm emits one MISSED line with missed slots and nothing without gate facts. Mutation (ignore isAncestor) must fail a case.
