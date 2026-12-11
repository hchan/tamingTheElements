---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD callers use ceilSecs

Use `ceilSecs` from `src/game/hud/stun-secs.ts` in `action-bar-tips.ts` and `round-announcer.ts` (`timerLabel`), and delete their local `TICKS_PER_SEC`. `action-bar.ts` is left alone (shared file).
