---
status: in-progress
added: 2026-11-28
---

# Umbrel spike trap deals 13% of its damage (outlier)

Measurement (2026-11-28, main 3c008f1, SIM_VERSION 122, Normal AI, 1104 matches, see `ideas/in-progress/trap-balance-findings.md`): Umbrel's spike trap hit 299 times for 39.4 damage per hit, 13.2% of all damage Umbrel dealt and 8 of the 31 trap KOs. Other damage traps give 2.3 to 5.7% and 20 to 36 per hit; the base is 18 and the hit floor 20.

Do next: find why (Umbrel's `damagePm`, element chart vs the roster, combo scaling), then check with 8+ seeds at Hard whether it repeats; if so cap per-hit scaling for traps. Sim change: needs a SIM_VERSION bump and golden re-record, so batch it. Win-rate effect alone (+8.7 vs traps off, noise +-10) is not proof.

## Findings (2026-11-28, measure and propose only; no sim edit)

Source reading only (`src/core/sim/systems/arcade/hit.ts` 110-128, `src/core/data/arcade-traps.ts`, `src/core/sim/arcade-numbers.ts`); the 299 hits / 39.4 per hit / 13.2% figures are the measurements above, not re-run here.

**Why 39.4 per hit.** A trap hit is `max(base * damagePm / 1000, TRAP_HIT_FLOOR)`, then the element chart, weather, Ember/Stoneskin and the combo scale (`racePm` is forced to 1000 so the race number is applied once). Spike base `TRAP_SPIKE_DAMAGE` is 18, floor `TRAP_HIT_FLOOR` is 20. Umbrel's `damagePm` is 2032 (`ARCADE_RACE_NUMBERS.umbrel = [8296, 2032]`), so 18 * 2032 / 1000 = 36.6. The measured 39.4 is 1.077x that (chart, Ember and combo mix, the same 1.0 to 1.16 spread 39e saw). Umbrel's damagePm is a high-life, low-damage trade (hpPm / damagePm about 4, as designed in `arcade-numbers.ts`), and the shared life-to-damage ratio is what makes the number big.

**Does Umbrel scale differently?** No: same formula as every trap owner. It is an outlier because the formula is linear in `damagePm` with no upper bound, and Umbrel has the highest damagePm of any hero that owns a damage trap. Among the other spike or bomb owners: fiara 1470, pax 1364, treenoc 1253, ouroth 1264, brazgor 850, lavax 848, sindarosa 760, rokcore 674 (so per-hit 13 to 36). Only zephra 2423, hyalia 2108 and glimmaw 2027 are higher, and those are water/air heroes with no damage trap. Second cause for the share (13.2%, not just 39 per hit): Umbrel's own kit is Spore Burst (base 6) and Mycelium Mend, so little other damage competes with the trap in the denominator. Expected-damage arithmetic: Umbrel's total is about 11,779 / 0.132 = 89k, so the spike is 2.2x a typical hero's 5.7% share even at a normal hit count.

**Ranked retune options** (all sim changes: SIM_VERSION bump and golden/baseline re-record; estimates are arithmetic on the measured 299 hits, not simulated):

1. **Cap the race number a trap uses**: `max(base * min(pm, TRAP_PM_CAP) / 1000, TRAP_HIT_FLOOR)` with `TRAP_PM_CAP` about 1500 (Fiara's 1470 is the top damage-trap owner). Umbrel hit falls from 39.4 to about 29 (-26%), damage 11.8k to 8.7k, share 13.2% to about 10%. Heroes at or under 1500 are unchanged, so goldens only move where Umbrel's trap fires. Best effect per risk; one new constant in `arcade-traps.ts`, one `Math.min` in `hit.ts`.
2. **Cap lower, about 1200**: Umbrel about 23.3 per hit, share about 7.5% (-40% damage); also trims Fiara (1470) and Pax (1364) traps by 18 to 12%, which the 2026-11-12 findings said not to buff and does not say to cut; more re-measuring.
3. **Stop applying damagePm to traps** (flat `TRAP_HIT_FLOOR` 20 for spike, 22 for bomb; the pre-39e value for races above 1000): Umbrel about 21.5, share about 6%; reverses WP 39e's intent for Fiara (35.8 down to about 22) and widens the gap in what Fiara gives up; largest change, hits every trap hero.
4. **Umbrel-only base**: spike base 18 to 12 for Umbrel via a per-race trap table. Hits only the outlier, but adds a per-hero special case that the roster otherwise avoids. Do this only if 1 is not enough.
5. **Do nothing**: the win-rate delta (+8.7 vs traps off, noise +-10) is not proof; 8 KOs of 31 across 1104 matches is 0.7 per 100 matches. Reasonable if 8+ seeds at Hard do not repeat the share.

**Recommendation:** option 1 (cap about 1500), only after the 8+ seed Hard repeat from "Do next". Filed as `ideas/brainstorm/trap-pm-cap-umbrel.md` (sim-blocked).
