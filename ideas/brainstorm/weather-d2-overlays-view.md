---
status: idea
added: 2026-11-28
---

# Weather D2: ambient overlays per stage

Brief D2 of [dynamic-weather-design-note](../done/dynamic-weather-design-note.md). Depends on D1 (crossfade view).

## Goal

Draw the ambient states of decision 3: fire (heat haze, ash fall), water (rain, storm with lightning, fog), earth (dust, sandstorm), air (wind, dry lightning). Reuse cast textures and presets by reference where the look matches (rain, dust, wind). Lightning is a short event inside the state and goes through `flash-gate.ts`, rate capped, off under reduced motion (decision 8). View only, existing weather sim fields at SIM_VERSION 123.

## Files likely touched

- new `src/game/fx/ambient-overlays.ts` and `ambient-overlays.test.ts`
- additive preset entries in `src/game/fx/weather-particles.ts` (shared with weather-particle-art; one agent at a time)

## Acceptance

- Test: every state of every stage maps to an overlay or preset; lightning flashes are gated and capped; reduced motion yields no particles.
- Real-game screenshot of each non-clear state on its stage (element-themed terrain, matching the game's look).
- `pnpm gate:fast` green.

Sim-blocked: no

Size: M (3 to 5 files).
