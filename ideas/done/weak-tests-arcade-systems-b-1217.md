---
status: done
added: 2026-12-17
priority: low
---

# Weak assertions in src/core/sim/systems/arcade tests, part b (files 11-20)

Files 11-20 of the alphabetical weak-assertion list (gem-earth-air, gem-effects, gems, guard-parry, guard, hazard, hit-amount, hit, meter, ot-venom). Every `toBeGreaterThan(0)` precondition was replaced by a value measured twice (identical both runs) and pinned: floats with `toBeCloseTo`, integers with `toBe`. Test files only.

Mutation proofs (one production constant changed, tests went red, constant reverted): HAZARD_DAMAGE_PM[1] 40 to 41 (hazard), GUARD_DRAIN_PM 8000 to 8100 (guard), OT_VENOM_HEAL_PM 500 to 400 (ot-venom). Not mutation-checked: the other seven files (pins are plain values and fail on any drift, but no reverted mutation was run).

Left unpinned on purpose: `gems.test.ts` `duel(1).state.gems.length > 0` (19 today, stage content changes it); `guard-parry.test.ts` and `hit.test.ts` `length > 0` uses are loop predicates or an exact boolean, not weak.

Left for part c: the remaining files that still match the weak patterns after the first 20 (super, supers, support-cleanse, tag, terrain-blast, terrain-data-layout, terrain-earth-air, terrain-rounds, terrain-weather, trap-chime, trap-lava, trap-maw, trap-moth, trap-tusks, trap-urchin, trap, walk, weather-charge).
