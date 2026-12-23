---
status: done
priority: low
added: 2026-12-23
---

# balance:compare and balance.ts take a --seeds N override instead of local edits to ARCADE_HARD_PARAMS.seeds

## Problem

Balance measurements needed local edits of the params' `seeds` because `balance:compare` had no seed-count override.

## Proposed fix

`--seeds N` (positive integer) in tools/sim/balance.ts, threaded into the run params and the recorded report params; `balance:record` refuses it; exclusive with `--seeds-2v2`. Default runs are byte-identical.

## Test

tests/repo/balance-seeds-flag.test.ts.

## Outcome

Done. `--seeds N` added and documented in docs/BALANCE.md. Test: tests/repo/balance-seeds-flag.test.ts.
