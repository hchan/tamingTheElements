---
status: done
sim: no
size: S
added: 2026-12-08
---

# ability-text derives ticks per second from TICK_MS

`src/game/platform/ability-text.ts` had a private `TPS = 50`. Derive it as `1000 / TICK_MS` from `@core/index`; test `secs(1000 / TICK_MS)` is one second.
