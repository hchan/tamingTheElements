---
status: done
sim: no
size: S
added: 2026-12-08
---

# foe-tray tick rate from TICK_MS

`src/game/hud/foe-tray.ts` hard-codes `const TPS = 50`. Derive it as `1000 / TICK_MS` (TICK_MS from `@core/index`). View only, no sim change.
