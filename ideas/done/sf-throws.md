---
status: done
added: 2026-11-12
---

# Throws and tech

Source of the idea: Street Fighter II / Marvel vs Capcom. A grab that beats guard, with a short whiff recovery and a tech window (press at the same moment to break it). Counters turtling, which the Turtle AI abuses.

## Progress (2026-11-29)

Already in the sim:
- Arcade grab flag on abilities (`grab`, `grabThrowPx`, data/abilities-b.ts); `wyrm-coil` (Ouroth) uses it. The hit beats Guard and Parry and throws the victim along the caster-to-victim direction (`sim/systems/arcade/wound.ts`).
- Snag rope throw (roots; a guarding foe wastes it), parry window (8 ticks) and guard, with a scripted-AI parry/guard reflex.

Missing:
- A universal throw button/command, a tech window (press at the same moment to break it), whiff recovery, and any Turtle-AI counter-pressure. No grab text reaches the player.

Ranked slices:
1. View-side: grab tooltip line (`src/game/hud/grab-tip.ts`, built; not yet wired into action-bar-tips). No src/core.
2. View-side: a "TECH!" prompt/flash helper once the sim exposes a tech event. Needs slice 3 first.
3. src/core (sim claim, goldens): tech window state, whiff recovery. Not while the night is NOT PUSHED.
4. src/core + AI: Turtle AI throws and techs; balance pass.
