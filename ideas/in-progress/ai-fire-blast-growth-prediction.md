---
status: in-progress
added: 2026-11-15
sim: yes (src/core/agents/scripted-ai; changes goldens/balance) | size: small | blocked-by: none
---

# ai-fire-blast-growth-prediction

Teach the Arcade AI that Fire Blast grows (75 x 15 to 115 x 55) so it dodges and aims using the grown box. Follow-up of [FUN-DESIGN 2.27](../../docs/FUN-DESIGN.md).

## Findings (2026-11-28, scoping only, no src/core change)

- Sim: Arcade Fire Blast grows 2 px per axis per tick for 20 ticks, centred, so the box goes 75x15 to 115x55 (`fireBlastStep` in `src/core/sim/systems/projectile.ts`; knobs in `src/core/sim/arcade-numbers.ts`; FUN-DESIGN 2.27). Growth then stops; only damage fades.
- AI gap: `observation.ts` builds `ArcadeView.shots` as a snapshot of each enemy projectile (`x, y, w, h, vx, vy`; `ShotView`). `impactIn` (`src/core/agents/scripted-ai/arcade-ai.ts`) sweeps that fixed-size box along its velocity for up to `ARCADE_AI_LOOKAHEAD` (40) game ticks. A young blast is therefore treated as 75x15 for the whole look-ahead, so the predicted hit time and the sidestep geometry (`sidestepBit`) are too optimistic while it is still growing (it can still gain up to 20 px of height on each side). `ShotView` carries no age or ability, so the AI cannot tell a growing blast from any other shot.
- Callers of `impactIn`/`soonestShot`/`sidestepBit`: `arcade.ts`, `arcade-kit.ts`, and tests `arcade-smarter.test.ts`, `arcade-tactics.test.ts`. `tools/sim/arcade-ai-v1/` is a frozen copy (guarded by `tests/repo/arcade-ai-v1-geometry.test.ts`) and must not change.
- Impact estimate: about 60 LOC, but it is AI behaviour, so it moves Arcade scripted-AI goldens/replays where an AI faces Sindarosa's blasts and the balance baselines (Sindarosa win rate, hits per cast in `ability:usage`). Needs a SIM_VERSION bump (currently 122) and a stated re-record reason. Goldens that replay raw inputs would not move.
- Design sketch: add an optional growth hint to `ShotView` (for example growth ticks left, filled from `spawnTick` age in `observation.ts`) and let `impactIn` expand the box per tick t (x -= g/2, w += g, same for y/h, until growth ends; ignore the wall clamp). Hint 0 keeps every other shot identical.

Follow-ups (max 2):
1. Opus planner brief: growth-aware `impactIn` with the `ShotView` hint, the list of affected goldens and baselines, and a test that fails without it (a blast that misses the snapshot box but hits the grown box).
2. After it lands, measure Sindarosa vs AI with `pnpm ability:usage` and `balance:compare` (the AI should dodge more blasts; check Sindarosa is not weakened).
