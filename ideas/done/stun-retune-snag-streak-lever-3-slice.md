---
status: done
priority: low
added: 2026-12-10
---

# Stun retune lever 3 (per-hit stun x 0.7) NO-GO, parked

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md. Lever 3 built behind `SHORT_HIT_STUN_ENABLED = false` / `SHORT_HIT_STUN_PM = 700`
(data/arcade-traps.ts) with `hitStunTicks()` in stun.ts (floored at MIN_HIT_STUN_TICKS); off is byte-identical (no SIM_VERSION bump, no re-record).

Measurement (`tools/sim/control-streaks.mts 24 120 1 --level=N`, 24 seeds, SIM_VERSION 153, flag forced on locally):

| level | longest Snag streak (game ticks), main -> on | streaks with Snag, on |
|---|---|---|
| 3 Normal | 119 -> 120 | 162 |
| 5 Hard | 110 -> 117 (top streak shown) | 378 |

Target 96 missed; the tail got no shorter (the long streaks are the root plus many 8-tick minimum stuns, which the floor keeps). Verdict NO-GO: flag
parked off, no retune, balance gate not run (the streak result decides).

## Remaining
- Lever 4 (super stun), shorter `SNAG_ROOT_TICKS` / root ends on first hit, `sim:match --tournament` lockShare, 2v2 life re-fit.
