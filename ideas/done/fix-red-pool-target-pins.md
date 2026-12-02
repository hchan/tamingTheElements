---
status: done
added: 2026-12-01
---

# Fix red: tick-prompt and OPTIMISTIC-CI pins still expect 15 builders after pool-size-matches-cpu-slots

## Problem

Tick-prompt, rule and OPTIMISTIC-CI pins still expected a fixed 15 builders after the pool size was tied to cpu slots, so tests were red, plus two lint errors.

## Proposed fix

The pins now read the poolTarget constants (.claude/tick-prompt.md, tests/repo/optimistic-ci-doc-exit-codes.test.ts, tests/repo/coord-state-lease.test.ts); the lint errors were fixed, one in src/game/app/training.ts.

## Test

tests/repo/tick-prompt.test.ts gained a pin; the other pin tests were updated.
