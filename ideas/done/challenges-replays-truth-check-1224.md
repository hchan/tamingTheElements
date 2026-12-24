---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# challenges-replays-truth-check-1224

Goal: check the World Tour Challenges (Daily, Survival, the climb ladder) and the replay features (watch again, share and import, ghost, input display) from start to finish. Find out whether they do what they say, and fix what is broken in the view or model layer.

## Outcome

Checked from the card to the result and from file to playback; fixed in the view and model layer. No sim data, goldens or `src/core` changes.

- World Tour Challenges (`src/game/app/challenges-truth-1224.dom.test.ts`, `src/game/app/daily-best-line.test.ts`, `src/game/app/arcade-survival.dom.test.ts`): the Daily result row shows the fight just played and says when your best still stands or was not saved; the Daily time counts sim ticks, not loading or pause; a Survival streak is saved after every round; a stored Ladder rung above 20 is ignored; with storage blocked the Ladder keeps its rung while the page is open.
- Replays (`src/game/app/replay-viewer-truth.dom.test.ts`, `src/game/app/replay-share.test.ts`, `src/game/app/input-display.test.ts`): messages stay on screen while a replay plays; a replay from another game version says so; no message shows the word ruleset; cut-off share text says it is damaged; Versus replays name the trap, cleanse and element buttons correctly.
- Found in the browser run (`tests/e2e/replay-input-display.spec.ts`): with a replay loaded, the fixed control bar covered the copy and paste row, so it could not be clicked; `src/ui/styles/replay-share.css` gives the row room to scroll clear.

Left as found: Survival carries life into the first round of the next best-of-3 only (a round reset in `src/core` restores full life), and the card does not mention carried life.
