---
status: done
added: 2026-12-08
sim: no
size: S
---

# terrain-view-util test: one HudRect cast

src/game/fx/terrain-view-util.test.ts has 3 `as unknown as HudRect` casts and 2 Phaser.Scene casts. Add a file-local `asRect(stub)` helper holding the only HudRect cast, route the 3 through it, and do the same for Scene (`asScene`). Assertions unchanged. Acceptance: HudRect-cast count 1; vitest for the file passes.
