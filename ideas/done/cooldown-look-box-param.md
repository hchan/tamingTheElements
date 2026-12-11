---
status: done
sim: no
size: S
added: 2026-12-08
---

# cooldownLook takes a box object

`cooldownLook` in src/game/hud/action-bar-cooldown.ts takes seven positional arguments, three of them box geometry (x, y, size). Group them as a `box` object so call sites use named fields. No behaviour change.
