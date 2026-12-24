---
status: done
added: 2026-12-24
sim: no
size: S
priority: medium
class: bug
---

# Finish what the Training and Challenges truth checks left open

## Problem

Left open by [training-mode-truth-check-1224](../done/training-mode-truth-check-1224.md) and [challenges-replays-truth-check-1224](../done/challenges-replays-truth-check-1224.md): "Last move" never reports a Super; a finished combo looks live; Player 2's input column always reads "no input"; clip recording counts paused time; "Dummy: Playback" with no clip just stands; challenge results are not announced; Survival claims a new best with storage blocked; the Daily best can rank a quicker defeat above a longer one; "Choose File" overlaps the Player 1 input column; the carried-life card text is silent about round 1.

## Fix

Reproduce each, then fix in the view or model layer only (no `src/core`).

## Outcome

All reproduced and fixed in the view and model layer. No `src/core`, golden or baseline changes.

- Training (`src/game/app/training-leftovers-1224.dom.test.ts`, on `training-page-testkit.ts`): "Last move" names a Super and a weather cast; an ended combo reads "Combo over"; Player 2's input column is hidden until the dummy presses something and then shows it; clip recording counts no time while paused or with the tab hidden; "Dummy: Playback" says there is no clip.
- Challenges (`src/game/app/challenges-truth-1224.dom.test.ts`): the result and its note are read out by screen readers; with storage blocked Survival says it was not saved instead of "New best!"; the card says carried life lasts for round 1 of the next fight only.
- Daily best (`src/game/platform/daily-challenge-record.test.ts`): any win beats any defeat, and the longer defeat beats the quicker one. Only outcome and time are stored, so damage dealt cannot be used.
- "Choose File" (`src/game/app/replay-viewer.dom.test.ts`, `tests/e2e/replay-input-display.spec.ts`): the input columns now hang above the replay control bar.

Still open:

- Charge is not reported in "Last move": both fixed Training fighters are ranged, so it cannot be cast there.
- "Last move" shows n/a for a Super's startup and a weather cast's recovery, which the view cannot measure.
- Player 1's on-screen input history still counts paused time (only clip recording changed).
- Survival still carries life into round 1 of the next fight only; that is a sim rule.
- The replay viewer status line shows the state twice ("Paused 2x Paused 2x, tick ..."), seen in screenshots both before and after this work; not changed.
