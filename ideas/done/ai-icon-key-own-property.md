---
status: done
sim: no
size: S
added: 2026-12-08
---

# aiIconKeyOfSprite own-property lookup

`aiIconKeyOfSprite('toString')` returned an inherited Object.prototype function. Use an own-property check in src/game/hud/ability-icon-art.ts and turn the `it.fails` case into a normal test.
