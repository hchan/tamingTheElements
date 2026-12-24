---
status: done
priority: low
added: 2026-12-24
sim: no
size: S
---

# magic-freeze-root-words-1224

With magic on, a Freeze is a root, so the root presentation built for Snag also shows for it: the status chip reads SNAGGED (src/game/hud/status-icons.ts), and the screen reader gets both "Enemy Freeze: you are rooted." and "You are rooted." (src/game/fx/defence-fx.ts). Decide whether the chip should name the freeze and whether the second line should be dropped for a Freeze. Found while building magic-spell-names-1224; not seen in a real game.

## Outcome

The chip reads FREEZE for a Freeze root and stays SNAGGED for a Snag (src/game/hud/freeze-root.test.ts). With magic on the generic "rooted" line is dropped for a Freeze, so the announcer's Freeze line is the only one (src/game/fx/defence-fx.test.ts, src/game/fx/defence-view.test.ts). Unchanged with magic off. Ring and ROOTED word are kept.
