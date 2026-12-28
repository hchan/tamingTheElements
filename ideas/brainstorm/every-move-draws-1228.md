---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# No hero, move or rare situation throws or leaves something stuck on screen in a fight

## Goal

Run computer-against-computer Arcade fights through the real Arena scene on a fake Phaser scene, covering every released hero
and every fight event, and look for thrown errors, unknown picture or sound keys, not-a-number or off-screen positions, things
left on screen and loop sounds that never stop.

## Files

- `src/game/scenes/every-move-draws.dom.test.ts`

## Acceptance

- The test passes, runs in under about 20 s, and every fault it finds has a fix with a case that failed before it.
