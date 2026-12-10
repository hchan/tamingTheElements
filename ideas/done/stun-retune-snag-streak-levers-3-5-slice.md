---
status: done
priority: low
added: 2026-12-08
---

# Stun retune lever 5 (post-cap invulnerability 20 -> 30) NO-GO, parked

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md. Cheapest of levers 3-5 = lever 5: `RECOVERY_INVULN_TICKS` 20 -> 30. Built behind
`LONG_RECOVERY_INVULN_ENABLED = false` (data/arcade-traps.ts) with `recoveryInvulnTicks()` in stun.ts; off is byte-identical (no SIM_VERSION bump, no re-record).

Measurement (`tools/sim/control-streaks.mts 24 120 1 --level=N`, 24 seeds, main of 2026-12-10, flag forced on locally):

| level | longest Snag streak (game ticks), off -> on | streaks with Snag, off -> on | streaks >= 120 wall |
|---|---|---|---|
| 3 Normal | 119 -> 124 | 207 -> 201 | 877 -> 875 |
| 5 Hard | 110 -> 110 | 330 -> 338 | 1185 -> 1193 |

Target 96 missed, and Normal got worse. Verdict NO-GO: flag parked off, no retune. The balance gate (arcade 1v1 40-60 %, 2v2 within 5.0pp)
was not run: the streak result already decides NO-GO, and flag-off balance is unchanged by construction.

## Remaining
- Lever 3 (HIT_STUN_TICKS) and lever 4 (super stun) unmeasured; shorter SNAG_ROOT_TICKS / root ending on first hit; `sim:match --tournament` lockShare; 2v2 life re-fit.
