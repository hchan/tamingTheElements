---
status: done
added: 2026-12-24
priority: low
sim: no
size: S
---

# reload-chime-frozen-tick-drift-1224

Goal: the Element "ready again" chime is due on the tick the sim lets the spell cast. `ReloadChime` counts sim ticks from the
cast, but the sim books the lock on the game clock, which stands still during hit-stop, super freezes and KO slow motion, so the
chime should sound early by every frozen tick inside the lock (read from the code, not measured). The view's
`actionBar(team).elemental.readyTick` and `actionBar(team).tick` are both game ticks.

Files: src/game/audio/arcade-cues.ts, src/game/audio/arcade-audio.ts

Test: cast, freeze for some ticks inside the lock; the chime is not due until the sim's ready tick.

Acceptance: hashes unchanged.

## Outcome

Confirmed against the real sim: with 60 frozen ticks inside the lock the chime played 60 ticks early (magic on and off). Frozen
ticks before the cast did not move it.
The chime now arms at the caster's own ready tick (`RenderView.gameClock.elementalReadyAt(sourceId)`) and counts
`gameClock.tick`. Reading by caster id keeps the same-tick tag case, so the per-element lock recording (`ReloadChime.see`) is gone.
No sim state, behaviour or SIM_VERSION change.

Tests: `src/game/audio/reload-chime-magic.test.ts` (real casts, all four elements, magic on and off), `src/game/audio/reload-chime.test.ts`.
