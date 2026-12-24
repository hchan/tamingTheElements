---
status: done
class: bug
priority: high
added: 2026-12-23
---

# Pool pacing counts claims from a clock that stepped back

## Problem

pacingVerdict dropped any claim with a negative age. When the wall clock stepped back after the first claim was written (PC run: "clock stepped back 7 s"), that claim was ignored, the second claim exited 0 and tests/repo/pool-claim-launched.test.ts:44 went red on the PC gate.

## Proposed fix

A claim dated up to PACING_SKEW_MS (5 min) ahead of now counts as age 0 (brand new); further ahead is a bad record and is still ignored. recentOwnClaim already treats a negative age as recent; other `now - since` sites are staleness checks and unaffected.

## Test

tests/repo/pool-pacing-future-claim.test.ts (slightly-future claims now give 19).

## Outcome

Fixed by clamping skewed claims to age 0; test: tests/repo/pool-pacing-future-claim.test.ts.
