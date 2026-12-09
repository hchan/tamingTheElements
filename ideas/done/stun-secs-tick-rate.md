---
status: done
sim: no
size: S
added: 2026-12-08
---

# stun-secs tick rate

`src/game/hud/stun-secs.ts` hard-codes `TICKS_PER_SEC = 50`. Use `1000 / TICK_MS` from `@core/menu-index` instead; update the test to match. Acceptance: no literal 50 in stun-secs.ts; tests green.
