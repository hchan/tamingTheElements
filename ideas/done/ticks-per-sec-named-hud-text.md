---
status: done
sim: no
size: S
added: 2026-12-08
---

# Named TICKS_PER_SEC in HUD text

Replace tick-rate literals (`left / 50`, inline `1000 / TICK_MS`, `slot.ticks / 50`) in tag-fx.ts, round-announcer.ts and training-panel-model.ts with a file-local `const TICKS_PER_SEC = 1000 / TICK_MS` (as in stun-secs.ts). Displayed texts unchanged.
