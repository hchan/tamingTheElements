---
status: done
sim: no
size: S
added: 2026-12-08
---

# Replay viewer: derive tick rate from TICK_MS

`src/game/app/replay-viewer.ts` hardcodes `REPLAY_TICKS_PER_SECOND = 50`. Use `1000 / TICK_MS` (import TICK_MS from `@core/menu-index`, never `@core/index`), reword the m:ss comment and the test title to drop the fixed 50 Hz.

Acceptance: no 50 constant left; replay-viewer and menu-index tests green.
