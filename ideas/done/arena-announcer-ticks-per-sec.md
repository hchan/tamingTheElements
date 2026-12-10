---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share TICKS_PER_SEC in arena-logic and announcer

Delete the local `const TICKS_PER_SEC = 1000 / TICK_MS;` in src/game/scenes/arena-logic.ts and src/game/a11y/announcer.ts; import it from src/game/hud/stun-secs.ts. Keep the Math.ceil calls (not ceilSecs, whose max(0) clamp would change behaviour).
