---
status: done
added: 2026-11-29
sim: no
size: S
---

# Combo counter pop is capped to 1 at 1280x720 (counter top 162 vs HUD ceiling 161)

Finding from a finished builder: in `tests/e2e/wipe-pop-shots.spec.ts` the combo counter's `popMax` is 1 at 1280x720, so the milestone pop never scales the number (scale stays 1). The reported cause: the counter's top (162) sits just below the HUD ceiling (161, `comboCeil` over the status chips), so there is no room to grow.

Check on main (2026-11-29): `popMax` and the "1 at 1280x720" finding are confirmed (spec comment at wipe-pop-shots.spec.ts:95; `popCap`/`obstacleCap` in src/game/hud/combo-anchor.ts). The literal 162 and 161 are NOT in the code (`NUMBER_TOP` is 120 in src/game/hud/arcade-hud.ts; the ceiling is `max(NUMBER_TOP, chip bottom + COMBO_CEIL_PAD)`), so they come from a runtime measurement and were not reproduced from code here. Next step: log `ceil`, the counter top and `popMax` from `arena.fx().comboBoxes` at 1280x720 to confirm.

Idea: lower the resting counter spot or shrink `COMBO_CEIL_PAD` so a pop of at least `COMBO_POP_SCALE` fits at 1280x720, then turn the spec's annotation into an assertion (`popMax > 1`). Related: [clear-of-pops-top-clamp](../done/clear-of-pops-top-clamp.md).

Done: commit 7c60f8059 (combo-anchor.ts leaves pop room), merged in 17bb9ee95.
