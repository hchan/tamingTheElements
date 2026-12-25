---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# fight-screen-moves-1224

Goal, part 1: every arena screen shows a working arena, exactly one canvas and no leftover overlay, card or dialog when it is reached from another arena screen in the same tab (Versus, World Tour, Training, lessons and drills, Challenges, Replay Viewer, Board clash, old story fight).

Lead (seen once, not investigated): changing the hash from an old story fight straight to `#training` showed no training arena; a fresh load of `#training` did.

Goal, part 2: apply the two-player round card line spacing rule to one player ([round-card-fourth-line-one-player-1224](../brainstorm/round-card-fourth-line-one-player-1224.md)), only if the two-player branch is on main.
