---
status: done
added: 2026-11-29
sim: no
size: S
---

# `__TTE__.arena.viewsReady()` stays false on `?ff=arenaDemo,arcade&manual=1&seed=7`

Found by the headless-fixed-tick-shots builder (branch worktree-agent-ab0ca61ee207a69cc, commit ef3d4914b): `waitForArena` times out although the app state is scene Arena, tick 0, paused. On the Mac fallback all 9 tests in `tests/e2e/headless-fixed-tick-shots.spec.ts` failed the same way, including 8 that passed on the PC earlier the same day. Possible regression on main or an environment problem.

`viewsReady` in `src/game/scenes/arena-probe.ts` is `(!c.arcadeHud() || c.rounds() !== undefined) && scene.scene.isActive(HUD_SCENE)`. Suspects: the HUD scene never active, or `rounds()` never set, under `arcade` with `manual=1`.

Plan: reproduce with one headless run (record `scene.scene.isActive(HUD_SCENE)`, `arcadeHud()`, `rounds()`); check `git log -5 -- src/game/scenes/Hud.ts src/game/scenes/arena-probe.ts`; fix with a test that fails without it, or record the evidence if environmental. Then unblock the owed hit-burst shots in ideas/brainstorm/headless-screenshot-followups.md.

Files: src/game/scenes/arena-probe.ts, src/game/scenes/Hud.ts, a test.

## Extra evidence (2026-11-29)

Curomo vs Pax Arcade start (e2e-curomo-arcade-arena-never-ready) also times out waiting for the arena to become ready, on both the PC and the Mac, and the same on unmodified main. Same symptom, likely same cause; no separate idea filed.
## Resolution (2026-11-29)
Cause: an import cycle across Vite chunks (weather-view -> ambient-weather-view -> ambient-overlays-view -> weather-view). `ambient-overlays.ts` destructured `LAYERS` at module load, while it was still uninitialised, so the chunk threw `r is not iterable`, the round-view chain never mounted and `viewsReady()` stayed false. Introduced by dynamic-weather-phase1 (d19ee92ea), which made ambient-weather-view import ambient-overlays-view. Fix: `OVERLAY_LAYERS` reads the layers lazily (getters). Test: `src/game/fx/ambient-overlays-cycle.test.ts`.
