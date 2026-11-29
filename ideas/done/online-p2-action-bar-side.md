---
status: done
added: 2026-11-28
---

# Online player 2 saw player 1's action bar

Goal: when online as player 2 (`LockstepSession.side === 1`) the action bar, input clock, tester bench, probe and Arcade foe tray follow the local team.

Root cause: the local agent is always agents[0] and `Arena.advance` maps it to the session side, but the HUD hardcoded team 0 (`createActionBar`, the keyboard clock, `benchRows`, `captureGranted`, `foeChips(view.actionBar(1))`).

Fix: `ArenaInputContext.side` (0 or 1, default 0) from `Arena.localSide()` (session or `launch.net` side); the foe tray uses `1 - side`; the probe reads `session.side`. Test: `src/game/scenes/arena-input.test.ts`. No src/core change.

Remaining team-0 uses (offline or Arcade-only, not changed): swap-feedback, announceEarlyTag, runLineFor, touch-controls.
