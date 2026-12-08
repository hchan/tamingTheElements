---
status: done
added: 2026-12-08
sim: no
size: S
---

# weather-paint-test-scene-cast

src/game/fx/weather-paint.test.ts has 3 `as unknown as Phaser.Scene` casts. Add one file-local `asScene(stub)` helper holding the only Scene cast and route the 3 through it. Assertions unchanged.
