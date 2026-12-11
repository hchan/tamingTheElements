---
status: done
added: 2026-12-10
priority: high
---

# lint-fix-arcade-audio

PC gate lint red on main 71bf6db: src/game/audio/arcade-audio.test.ts:50 floating promise (a.unlock()). Fix: `void a.unlock();`. Introduced by 7938961f0 (area-blast-terrain-hit-event).
