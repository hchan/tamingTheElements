---
status: done
priority: low
added: 2026-12-10
---

# Hard AI damage per cast, L5 vs L3 measurement (hard-ai-damage-per-cast-measure)

Tooling plus measurement, no change under `src/`. Follow-up of [hard-ai-damage-per-cast-column](hard-ai-damage-per-cast-column.md).

Tool: `tools/sim/ability-usage.ts --compare <other.json>` prints a per-slot table (base file, this run, delta = this run minus the file) and the mean absolute delta, using `compareLevels`, `parseUsageRows` and `formatCompare`. Test: `tests/repo/ability-usage.test.ts` ("--compare path").

Measurement (estimates, 4 seeds x all pairings, Arcade, full roster, default seed 1): `--roster full --ai-level 5` against `--ai-level 3`; delta = L5 minus L3 damagePerCast. Mean absolute delta over 48 slots 3.15. Of the 39 slots that deal damage, 24 lose more than 0.5 damage per cast at L5 (mean delta -3.47).

Under-played heroes (fiara, lavax, sindarosa, glimmaw, abyssor, hyalia, nykra; 11 damage slots): mean delta -5.13. Largest: ishimi circus-of-slime 41.9 to 17.4 (-24.5), hyalia bell-pulse 30.6 to 15.1 (-15.5), quarrak hurl-rock -10.7, kindrel cinder-spray -10.1, glimmaw lure-orb -9.5, sindarosa fire-blast 14.0 to 6.3 (-7.7), hyalia stinging-filament -7.7, fiara fireball 4.6 to 1.9, lavax crimson-fire 5.6 to 1.9, abyssor abyssal-pull 5.9 to 1.8.

Over-played heroes (treenoc, vortigal, echo, brazgor, ouroth; 9 damage slots): mean delta +0.40. Treenoc vines +1.3, brazgor forge-gore +1.7, vortigal stoop +1.4, ouroth wyrm-coil +1.0, echo about 0.

Reading: value per cast falls at L5 for the weak ranged and projectile kits and is flat for the strong melee and control kits. Hard casts the same ability more often (see [hard-ai-usage-l5-vs-l3](hard-ai-usage-l5-vs-l3.md)) but each cast lands less, which fits the spread. Caveat: damage per cast is correlated with fight length and range (L5 may cast more at range, more misses); it is a correlate, not proven cause.

Gaps: single seed set, no confidence interval; per-cast damage not split by range or by target state; no run with the full 24 vs Normal. Raw outputs were in the worktree `.scratch/` (l3.json, l5.json), not committed.
