---
status: done
added: 2026-12-02
sim: no
---
# pacing-verdict-corrupt-claim

## Problem
`readClaims` now returns corrupt claim records with a NaN `since`. `pacingVerdict` and `recentOwnClaim` (tools/ci/pool-pacing.ts) were not checked against them: NaN comparisons are false, so a NaN age must not count as a recent claim and must not block launches. Also `readClaims` prints the corrupt-record line on stderr on every call, and one `pool:check` run calls it several times.

## Proposed fix
Pin the behaviour with tests (corrupt record never blocks or crashes pacing, also a hand-built `slug:` claim with NaN `since`). Dedupe the stderr line per file within one process.

## Test
tests/repo/pool-pacing-corrupt-claim.test.ts.
