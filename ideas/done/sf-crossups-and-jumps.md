---
status: done
added: 2026-11-12
---

# Jump and cross-up

Source of the idea: Street Fighter II / Marvel vs Capcom. The arena is top-down, so a hop (short airborne dodge that passes projectiles, vulnerable to anti-air) could stand in for SFII jumps and cross-ups. Design first: it changes Dash and Guard roles.

## Progress 2026-11-29 (audit, no code)

Built: nothing named hop or jump. Related pieces exist: Dash (`dashTick`, dash curve, dash-attack cancel, SIM_VERSION 66, see sf-mvc-feel), an "airborne" test in `src/core/sim/systems/arcade/hazard.ts` (dashing or knocked back takes the larger gust push), walk inertia, wall slide, Zephra's backward Skitter hop (an ability, not a general move), and the AI hop rule in scripted-ai. Dash input and HUD (`src/game/app/touch-controls.ts`, `first-run-hint.ts`) are the only action-bar surface; there is no shadow or lift draw for any airborne state in `src/game`.

Missing: a hop action and input bit, hop state per character (ticks left, lift), projectile pass-through while hopping, anti-air vulnerability, cross-up facing flip, AI use, and any view for it.

Ranked remaining slices:
1. Design note in docs/FUN-DESIGN (hop versus Dash and Guard roles, frame data, cooldown). No code, no src/core.
2. Sim: hop state, input bit, projectile pass-through, vulnerability window (src/core, SIM_VERSION bump, goldens, balance re-record; one sim agent).
3. Sim: cross-up facing rule (src/core).
4. AI: hop use in scripted-ai (src/core/agents, touches balance).
5. View: lift offset plus ground shadow scale and fade from the hop tick (src/game only, pure helper; needs slice 2 to feed it, so not built yet).
6. Input and HUD: key binding, touch button, first-run hint (src/game, needs slice 2).
