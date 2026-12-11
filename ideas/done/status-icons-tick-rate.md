---
status: done
sim: no
size: S
added: 2026-12-08
---

# status-icons TICKS_PER_SEC from TICK_MS

`src/game/hud/status-icons.ts` hardcodes `TICKS_PER_SEC = 50`; derive it as `1000 / TICK_MS` and use it in the test's `secsLeft` case.
