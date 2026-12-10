---
status: done
priority: low
added: 2026-12-08
---

# Stun retune, Snag streak lever: root ticks into comboStunTotal (NO-GO, parked)

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md (slice slug stun-retune-snag-streak-levers-slice).

Lever built: a fresh stun chain on a Snag-rooted fighter starts `comboStunTotal` at the root ticks left (capped at `COMBO_STUN_CAP_TICKS`; the
full root the Snag's own hit just set is not counted, or the Snag hit would cap-recover itself: the first attempt did that and broke
`stun-hit.test.ts` "Entangling Vines is Snag in Arcade").

Measurement (`tools/sim/control-streaks.mts 24 120 1 --level=N`, 24 seeds, SIM_VERSION 149 before, lever on after):

| level | longest game streak with Snag, before -> after | without Snag | streaks >= 120 wall ticks |
|---|---|---|---|
| 3 Normal | 121 -> 119 | 65 -> 65 | 840 -> 834 |
| 5 Hard | 113 -> 107 | 65 -> 65 | 1245 -> 1242 |

Target 96 is missed (measurement). The lever barely moves the tail, so verdict NO-GO: no hero retune, no balance gate, no SIM_VERSION bump, no golden
or baseline re-record. The lever is parked behind `SNAG_ROOT_COUNTS_IN_STUN_BUDGET = false` (data/arcade-traps.ts) with the pure helper
`rootStunSeed` in stun.ts; with the flag off the sim is byte-identical to v149 (goldens unchanged). Test: stun-hit.test.ts pins the flag off and the helper.

## Remaining

- The long Snag streaks are mostly the Snag root plus chained hit-stuns after the root ends (root 60 + stun chain <= 60 + immunity gaps); a larger
  fix is a shorter `SNAG_ROOT_TICKS` or a root that ends on the first hit, which is a hero-level retune (not done here).
- Levers 3 to 5 of ideas/done/stun-overpowered-retune-sim.md (per-hit stun, super stun, `RECOVERY_INVULN_TICKS`) and `sim:match --tournament` lockShare still unmeasured.
- 2v2 life re-fit (`ARCADE_2V2_LIFE_PM`) still owed.
