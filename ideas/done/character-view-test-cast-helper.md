---
status: done
added: 2026-12-08
sim: no
size: S
---
# character-view-test-cast-helper

File src/game/views/character-view.test.ts only. Four of five `as unknown as` casts target Phaser.Scene; replace them with one module-level helper. Assertions unchanged. Test: vitest run of that file, same count, green.
