---
status: done
priority: low
added: 2026-12-10
---

# Hard AI: no dodge for a shot not yet in flight (hard-ai-dash-avoid-flag) - NO-GO

Follow-up of hard-ai-asymmetric-level-measure (commit 2c452a0b1, not yet on main when this was built; its `--level-a/--level-b/--track` tool change was applied to the working tree only for the measurement and is not part of this commit). The measure showed Hard targets, not Hard shooters, cause the hit-rate drop (L3 shooter vs Hard target 0.707 hit/cast vs 0.935 vs L3).

Built dark: `ARCADE_AI_HARD_NO_STILL_DODGE_ON = false` (`arcade-ai-knobs.ts`, same pattern as `ARCADE_AI_HARD_NO_SIDESTEP_ON`), constructor parameter `noStillDodge` on `ArcadeTactics`. When on, a Hard AI committed to a DODGE plan does not dash for a shot with zero velocity (not yet in flight) and falls through to normal play. Flag off: behaviour unchanged (no SIM_VERSION bump). Prior check: no such flag existed (`git grep ARCADE_AI_ src/core`, `git log main --grep=dash`).

Test: `src/core/agents/scripted-ai/arcade-hard-still-dodge.test.ts` (dark default, off dashes for a still shot, on does not, on still dashes for a moving shot). With the logic reverted: `AssertionError: expected 2048 to be +0` in "flag on: a still shot draws no dash".

Measurement (estimates): `tools/sim/ability-usage.ts --ruleset arcade --roster full --seeds 8 --seed 3001 --level-a 3 --level-b 5 --track a`, L3 shooter vs Hard target, 39 damage slots with over 20 casts. Flag OFF: 0.707 hit/cast, 108459 casts. Flag ON: output JSON byte-identical to OFF (same 0.707, same casts).

Verdict: NO-GO. The flag has zero effect: `ArcadeView.shots` lists only live projectile entities and the sim has no cast wind-up entity, so the AI never sees a "not yet in flight" shot that it dodges (stationary shots are melee boxes, which the sidestep already ignores). The Hard target's avoidance must come from moving projectiles (dash toward foe or sidestep, already tested in hard-ai-no-sidestep-dark, also NO-GO), guard/parry plans, or movement. Next measurement, if wanted: split Hard-target avoidance by plan (PARRY, DODGE, guard reflex) with per-plan counters. Flag stays off; could be deleted.

Gaps: single seed set of 8, no CI; no per-plan counters; REPO-MAP not edited (frozen): the new test file needs a row if the repo-map test pins tests.
