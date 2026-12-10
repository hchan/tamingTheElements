---
status: done
priority: low
added: 2026-12-08
---

# Audio duck never shortens

`AudioManager.consume()` and `playSfx(id, true)` set `duckUntil = now + DUCK_MS`, cutting short a longer duck already running (the arcade audio uses `Math.max`). Both now use `Math.max(this.duckUntil, now + DUCK_MS)`.
