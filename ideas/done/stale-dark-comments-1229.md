---
status: done
added: 2026-12-29
priority: low
sim: no
---
# Correct the sim comments that still call a live feature dark.

Many comments in `src/core` said a feature was built but switched off, or not yet used, after it had gone live. Each was checked
against the flag it describes. Comments only.

## Files
- `src/core/agents/scripted-ai/arcade-ai-knobs.ts`
- `src/core/agents/scripted-ai/arcade-chime.ts`
- `src/core/agents/scripted-ai/arcade-gnarl.ts`
- `src/core/agents/scripted-ai/arcade-hyper-chain.ts`
- `src/core/agents/scripted-ai/arcade-lava.ts`
- `src/core/agents/scripted-ai/arcade-leech.ts`
- `src/core/agents/scripted-ai/arcade-maw.ts`
- `src/core/agents/scripted-ai/arcade-shell.ts`
- `src/core/agents/scripted-ai/arcade-tusks.ts`
- `src/core/agents/scripted-ai/arcade.ts`
- `src/core/agents/scripted-ai/index.ts`
- `src/core/board/power-points.ts`
- `src/core/data/ambient-effects.ts`
- `src/core/data/arcade-minions.ts`
- `src/core/data/arcade-snapback.ts`
- `src/core/data/arcade-traps.ts`
- `src/core/data/arcade.ts`
- `src/core/data/text-ids.ts`
- `src/core/sim/events.ts`
- `src/core/sim/match.ts`
- `src/core/sim/state.ts`
- `src/core/sim/systems/arcade/ambient-weather-step.ts`
- `src/core/sim/systems/arcade/ambient-weather.ts`
- `src/core/sim/systems/arcade/assist-hit.ts`
- `src/core/sim/systems/arcade/assist-phase.ts`
- `src/core/sim/systems/arcade/charge.ts`
- `src/core/sim/systems/arcade/gems.ts`
- `src/core/sim/systems/arcade/hit.ts`
- `src/core/sim/systems/arcade/over-time.ts`
- `src/core/sim/systems/arcade/stun.ts`
- `src/core/sim/systems/arcade/support.ts`
- `src/core/sim/systems/arcade/terrain-layout.ts`
- `src/core/sim/systems/arcade/terrain.ts`
- `src/core/sim/systems/arcade/trap.ts`
- `src/core/sim/systems/melee.ts`
- `src/core/sim/systems/projectile.ts`
- `src/core/sim/systems/status.ts`
- `src/core/sim/view-trap-moments.ts`
- `src/core/sim/view.ts`

## Outcome
Comments corrected in 39 files under `src/core`. Comments about features that are still off (parked AI knobs, crowd
control, summons, roll, super jump, counter swap, snapback, terrain slow, minion wave and burst hits) stay dark. Wrong go-live
versions in `src/core/data/arcade-traps.ts` were corrected too. TypeScript 6 `transpileModule` with comments removed gives
identical output before and after for every changed file, so there is no SIM_VERSION, golden or baseline change.
