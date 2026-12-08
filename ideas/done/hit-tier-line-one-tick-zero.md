---
status: done
added: 2026-12-01
---

# Hit tier line: one-tick stun shows 0.0 s

## Problem

`hitTierLine` used `Math.round(stunTicks/5)/10`, so 1-2 ticks of stun read "stun 0.0s" and `Infinity` read "stun Infinitys".

## Proposed fix

Non-finite stun gives no stun part; round up to 0.1 s with `Math.ceil(stunTicks / 5) / 10` (inlined, no `./stun-secs` import).

## Test

`hitTierLine(0,1)` is 'Light hit, stun 0.1s'; `hitTierLine(0, Infinity)` is 'Light hit'. The old 12-tick case now reads 0.3s (0.24 s rounded up).
