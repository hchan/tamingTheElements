---
status: done
added: 2026-12-01
---

# round-pacing, range-probe, stun-lock: strict CLI arg parsing

## Problem

The round-pacing, range-probe and stun-lock sim CLIs did not parse their args strictly.

## Proposed fix

tools/sim/round-pacing.ts, range-probe.ts and stun-lock.ts now parse their args strictly.

## Test

Added tests/repo/sim-cli-args-2.test.ts.
Done: 2026-12-01. round-pacing, range-probe and stun-lock export parseIntFlag (digits only, ranged; bad value names the flag and exits 2); tests/repo/sim-cli-args-2.test.ts. balance.ts --tolerance already rejects NaN/negatives.
