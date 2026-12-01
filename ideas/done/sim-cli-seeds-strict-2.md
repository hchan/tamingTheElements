---
status: done
added: 2026-12-01
---

# round-pacing, range-probe, stun-lock: strict CLI arg parsing

## Problem

TODO

## Proposed fix

TODO

## Test

TODO
Done: 2026-12-01. round-pacing, range-probe and stun-lock export parseIntFlag (digits only, ranged; bad value names the flag and exits 2); tests/repo/sim-cli-args-2.test.ts. balance.ts --tolerance already rejects NaN/negatives.
