---
status: done
added: 2026-12-10
---

# Register the Board scene

Parent: board-layer-phaser-scene. `Board` is now last in the scene list of `src/game/boot/phaser-config.ts` (after Cinematic); nothing starts it and there is no menu entry. `phaser-config.dom.test.ts` pins the order.
