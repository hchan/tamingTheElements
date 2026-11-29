---
status: done
added: 2026-11-15
---

# Walking cancels a melee lunge

A held walk key cancels the lunge shove visually and in the AI command. Decide whether the lunge should survive a walk command, since wallHold now injects walk away at the wall.

## Findings (2026-11-29)

Sim-blocked: yes. Every hook point is in `src/core`, so any behaviour change moves goldens and baselines.

Hook points:
1. `src/core/sim/systems/movement.ts` `arcadeMove`: `stepKnockback` (the lunge rides the knockback slot, `kbVx`/`kbVy`, set by `setLunge` in `src/core/sim/systems/arcade/knockback.ts`) runs first, then the input step adds the held walk on top. Where a held walk or the foe-facing aim overrides the lunge direction is decided here, not in `setLunge`.
2. `src/core/sim/systems/melee.ts` (~l.229): a lunging melee box follows the caster's `dir` every tick, so a `s.dir` change from a walk command moves the box off the lunge line. Option: latch the aim at cast.
3. AI command: `src/core/agents/scripted-ai/arcade-ai-wall.ts` `wallHold`, applied by `wallHoldStep` in `arcade-movement.ts` (chain in `arcade.ts` ~l.123), injects a walk away at the wall during the lunge. Option: skip `wallHoldStep` while the caster's lunge slot is live (needs the AI view to expose it).
4. View: the lunge shove is drawn in `src/game/views/pose-melee.ts`; follow the sim, no separate fix.

Needs a sim claim, a `SIM_VERSION` bump and re-recorded Arcade baselines. Not started.
