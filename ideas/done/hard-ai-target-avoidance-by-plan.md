---
status: done
priority: low
added: 2026-12-10
---

# Hard AI: target avoidance split by reaction (hard-ai-target-avoidance-by-plan)

Follow-up of [hard-ai-dash-avoid-flag](hard-ai-dash-avoid-flag.md) (its "Next measurement"); parent [hard-ai-spread](../brainstorm/hard-ai-spread.md). Measurement only, nothing under `src/` changed.

New `tools/sim/hard-target-avoidance.ts` (loop copied from `ability-usage.ts`, commands only read). On each tick where an enemy projectile with non-zero velocity heads at the tracked target (positive dot product, line within the summed half-extents of the target centre) the target's command is bucketed guard > dash > move only > none. A shot takes the strongest reaction seen while it threatened; outcome is hit (`hitConfirmed`), blocked (`guarded`/`parried`) or miss. Pure classifier (`reactionOf`, `strongest`, `threatens`, `classifyTick`) and argument parsing (`parseLevels`, `parseSeedStart`) are tested in `tests/repo/hard-target-avoidance.test.ts`.

Run: `tsx tools/sim/hard-target-avoidance.ts --levels 3:3,3:5 --seeds 8 --seed 3001 --roster full` (24 races, every ordered pairing, 4416 matches per row; output `.scratch/hard-target-avoidance.json` and `.txt`). All numbers are estimates.

```
L3 shooter vs L3 target  (matches 4416, unseen hits 5464)
reaction  ticks    shots   hit%   blocked%  miss%
none      1346643    17165   61.2    0.1      38.7
move      1603031   120425   68.6    0.2      31.3
dash        13582     5386   44.0    0.0      56.0
guard      598693    61850   13.1   66.8      20.1
all shots 204826, hit rate 50.6%

L3 shooter vs L5 target  (matches 4416, unseen hits 2325)
reaction  ticks    shots   hit%   blocked%  miss%
none       969474     7227   42.2    0.6      57.2
move      1291732    36166   33.1    0.8      66.1
dash        27820     4900   22.2    0.6      77.1
guard      782288   104638   12.1   66.0      21.9
all shots 152931, hit rate 18.8%
```

Reading: the Hard target's gain is movement, not dashing or guarding. Guard shots behave the same at both levels (about 12-13% hit, 66% blocked). Shots that meet a move-only reaction hit 68.6% against L3 but 33.1% against Hard, and the Hard target meets far fewer shots with guard-less reactions in absolute terms (threatened shots 152931 vs 204826, mostly fewer move shots: 36166 vs 120425). Dash is rare (about 5k shots) at both levels, consistent with the dash flag NO-GO. So the next lever to inspect is how the Hard AI moves (positioning that makes shots miss or never threaten), not a dash or guard rule.

Revert check: swapping the guard branch of `reactionOf` to return `'dash'` fails "ranks guard over dash over move over none" with `AssertionError: expected 'dash' to be 'guard'`; restored, 4 tests pass.

Gaps: 8 seeds, one seed start; "unseen hits" (5464 and 2325) are hits by projectiles never seen threatening first (spawned adjacent, or off my line test), so the hit% above is of seen shots only and understates hit rates; entity-id reuse within a tick is not detected; a shot's bucket is its strongest reaction, not the plan the AI chose (no AI internals read, so PARRY/DODGE plans are not separated from guard reflex); REPO-MAP not edited (frozen).
