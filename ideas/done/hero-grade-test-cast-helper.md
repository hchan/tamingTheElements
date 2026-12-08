---
status: done
added: 2026-12-08
sim: no
size: S
---

# hero-grade test: one texScene helper instead of inline scene casts

Replace the inline `{ textures: {...} } as unknown as Phaser.Scene` casts in src/game/fx/hero-grade.test.ts with one module-level `texScene(exists, get?)` helper. Assertions unchanged; cast count 1 or less.
