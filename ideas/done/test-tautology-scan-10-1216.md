---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 10

Scope: src/core/sim (walk, supers, melee, view) and tests/repo (run-match-sim, ability-usage, fun-metrics, touched-specs). Five tightenings, test only.

| file | fix |
|---|---|
| arcade/walk.test.ts | dash-cancel "runs on" pins dashTick to the cancel tick; dropped the `DASH_RECOVERY_TICKS > 0` constant check |
| arcade/supers.test.ts | Hailstorm end state asserts no projectile is left alive (was `abil[k]` toBeDefined, always true) |
| melee.test.ts | dead flag asserted equal to the flag, not just truthy |
| view.test.ts | dropped redundant toBeDefined before toEqual |
| run-match-sim.test.ts | idle side deals 0 damage in the flipped-team case too |

Proved red by mutation: run 200 -> 1 ticks in the Hailstorm test fails it. Others are tightenings, not proved red.
