---
status: idea
priority: low
added: 2026-12-24
sim: no
size: S
---

# magic-freeze-root-words-1224

With magic on, a Freeze is a root, so the root presentation built for Snag also shows for it: the status chip reads SNAGGED (src/game/hud/status-icons.ts), and the screen reader gets both "Enemy Freeze: you are rooted." and "You are rooted." (src/game/fx/defence-fx.ts). Decide whether the chip should name the freeze and whether the second line should be dropped for a Freeze. Found while building magic-spell-names-1224; not seen in a real game.
