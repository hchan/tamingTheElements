---
status: done
priority: low
added: 2026-12-10
---

# Hard AI hit-rate drop: shooter or target? (hard-ai-asymmetric-level-measure)

Tooling plus measurement, no change under `src/`. Follow-up of [hard-ai-damage-split-by-range](hard-ai-damage-split-by-range.md), which could not tell a worse Hard shot from a Hard target dodging because both fighters shared the level.

Tool: `tools/sim/ability-usage.ts` takes `--level-a N --level-b N` (side a = p1, side b = p2; `--level-a` overrides `--ai-level`, `--level-b` defaults to the same level, so old runs are unchanged) and `--track a|b` (count only the fighters of that side, so the rows are the shooters). `raceLevels(aFirst, levelA, levelB)` maps sides to the pairing's races (the first race alternates sides by seed). Tests: `tests/repo/ability-usage.test.ts` ("per-side AI level"); with `tools/sim/ability-usage.ts` reverted both new tests fail (`TypeError: raceLevels is not a function`; `expected { seed: 1, aiLevel: 3, ... } to deeply equal { seed: 1, aiLevel: 5, ...(3) }`).

Measurement (estimates; full roster, Arcade, 8 seeds x 66 pairings, seed 3001, tracked side = shooter, 39 damage slots with over 20 casts in every run):

| run (shooter vs target) | mean hit/cast | mean dmg/cast | casts |
|---|---|---|---|
| L3 vs L3 | 0.935 | 20.00 | 138905 |
| Hard vs Hard | 0.714 | 16.36 | 100685 |
| Hard vs L3 | 0.938 | 20.36 | 122211 |
| L3 vs Hard | 0.707 | 16.17 | 108459 |

Verdict: the drop follows the TARGET's level. A Hard shooter against an L3 target hits as often as an L3 shooter (0.938 vs 0.935); an L3 shooter against a Hard target drops as far as Hard vs Hard (0.707 vs 0.714). Per slot (hit/cast, L3v3, Hv H, H vs L3, L3 vs H): hyalia bell-pulse 2.57, 1.28, 2.42, 1.20; ishimi circus-of-slime 1.77, 0.61, 1.69, 0.61; abyssor abyssal-pull 0.69, 0.19, 0.70, 0.13; fiara fireball 0.53, 0.19, 0.56, 0.18; quarrak hurl-rock 0.51, 0.19, 0.51, 0.16; kindrel cinder-spray 2.50, 1.85, 2.58, 1.02. So the Hard shot is not worse; the Hard target avoids more (dash and sidestep, [hard-ai-no-sidestep-dark](hard-ai-no-sidestep-dark.md)). Side note: the Hard shooter still casts about 12 percent less than L3 (122k vs 139k) in whole-match counts, though matches end sooner or later with the target level, so that is not separated here.

Gaps: single seed set of 8, no confidence interval; shooters are always side a (p1) and the first race alternates by seed, so a p1/p2 side effect is not separated; whether the avoidance is dashing or sidestepping is not measured (needs per-target move counts, or a dark flag run); no split by target state.
