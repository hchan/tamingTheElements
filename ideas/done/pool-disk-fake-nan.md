---
status: done
added: 2026-12-01
---

# pool-disk fake free GB NaN reports ok

## Problem

`freeGb` in tools/ci/pool-disk.ts returned `Number('abc')` = NaN when `TTE_POOL_FAKE_FREE_GB` was non-numeric. `NaN < floor` is false, so the verdict printed "disk ok: NaN GB free".

## Proposed fix

Ignore an override that is not a finite number and fall through to the real `df` reading.

## Test

tests/repo/pool-disk.test.ts: an 'abc' override yields a finite value and a line without NaN. Fails without the fix (confirmed).
