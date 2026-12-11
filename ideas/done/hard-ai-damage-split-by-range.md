---
status: done
priority: low
added: 2026-12-10
---

# Hard AI damage per cast split by hit rate and range (hard-ai-damage-split-by-range)

Tooling plus measurement, no change under `src/`. Follow-up of [hard-ai-damage-per-cast-measure](hard-ai-damage-per-cast-measure.md).

Tool: `tools/sim/ability-usage.ts` rows now carry `damagePerHit` and `meanCastDistance` (distance to the nearest other fighter at the tick a cast is seen, summed in `distSum`); `hitsPerCast` is the hit rate (hits per cast, above 1 for multi-hit abilities). `--compare` prints a second table per slot using `splitDelta(a, b)`: the damagePerCast change split exactly into a hit-rate part and a damage-per-hit part, plus the change in hit rate, damage per hit and cast distance. Tests: `tests/repo/ability-usage.test.ts` ("split by range"); with the hit-rate part forced to 0 the split test fails: `AssertionError: expected 1 to be close to -2, received difference is 3`.

Measurement (estimates; full roster, Arcade, 8 seeds x 66 pairings, seed 3001, both fighters at the same AI level, L5 minus L3). Over the 39 slots that deal damage: mean damagePerCast delta -3.63, of which hit rate -3.93 and damage per hit +0.30; mean cast distance +25 world units (about +8 percent; many slots 300+ at L3).

Result: the drop is hit rate, not damage per hit and not cast distance.
- Damage per hit is unchanged for nearly every slot (ishimi circus-of-slime 25.3 to 25.0, quarrak hurl-rock 34.8 to 34.9, hyalia bell-pulse 12.7 to 12.6).
- Hit rate falls by about 60 percent on the weak ranged kits: hurl-rock 0.52 to 0.18, fiara fireball 0.53 to 0.19, lavax crimson-fire 0.49 to 0.18, sindarosa fire-blast 0.45 to 0.19, glimmaw lure-orb 0.56 to 0.23, hyalia stinging-filament 0.61 to 0.23, abyssor abyssal-pull 0.69 to 0.19 (cast distance 194 to 192, so not range), ishimi circus-of-slime 1.80 to 0.68 (-28.4 of the -28.6 change is hit rate).
- Distance rises (kindrel ember-bite 75 to 127, abyssor tentacle-lash 75 to 126, vortigal talon-rake 79 to 128) but those melee slots barely change in hit rate (0.78 to 0.56 for ember-bite is the exception); several ranged slots drop the same without any distance change (abyssal-pull, cinder-spray 94 to 97 with 2.51 to 1.92 hit/cast).
- Strong melee/control slots are flat: treenoc vines 0.93 to 0.94, echo hurricane 4.96 to 5.07, brazgor forge-gore 0.84 to 0.88, ouroth wyrm-coil 0.79 to 0.80, vortigal stoop 0.77 to 0.80.
- Casts per slot fall about 25 percent for the ranged kits (fiara fireball 17952 to 13447) and about half for melee-ish ones (vortigal talon-rake 6021 to 1995), so Hard casts less per slot-tick here (this seed set, whole-match counts), while the cast-rate result in [hard-ai-usage-l5-vs-l3](hard-ai-usage-l5-vs-l3.md) was per minute.

Reading: projectiles miss far more when BOTH sides are Hard. The likely cause is the Hard target dodging (dash and sidestep, see [hard-ai-no-sidestep-dark](hard-ai-no-sidestep-dark.md)), not a worse shot; this run cannot separate the two because both fighters share the level (hypothesis).

Gaps: no asymmetric run (Hard shooter against an L3 target, and L3 shooter against Hard) to split shooter quality from target dodging; no confidence interval (single seed set of 8); distance is world units at the first tick a cast is seen, not the projectile flight length; no split by target state (dashing, stunned).

Raw outputs were in the worktree `.scratch/` (l3.json, l5.json), not committed.
