---
status: done
added: 2026-12-08
sim: no
size: S
---

# action-bar-view test: one Scene cast

src/game/hud/action-bar-view.test.ts has 3 `as unknown as Phaser.Scene` casts. Add one file-local `asScene(stub)` helper holding the only Scene cast and route the 3 through it (no generic type params: lint rule no-unnecessary-type-parameters). Assertions unchanged. Acceptance: Scene-cast count 1; vitest for the file passes.
