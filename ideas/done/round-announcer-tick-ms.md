---
status: done
sim: no
size: S
added: 2026-12-08
---

# round-announcer TICK_MS from core

`src/game/hud/round-announcer.ts` declares its own `TICK_MS = 20`. Import it from `@core/index` and re-export it so round-view.ts and the test keep working; add a test that the re-export equals core's value.
