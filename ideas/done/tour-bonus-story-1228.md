---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A World Tour Bonus Stage left before it ends is played when the player comes back

## Goal

Drive the real tour, bonus stage and story modules in unit tests the way a player might: leave between the knockout and the result
on win 3 or 6 (seen: this skips the bonus stage), reload during a bonus stage, leave it by Escape or Back, press Continue twice,
switch tabs while it runs, and let a picture fail to load. Fix what a player would notice. A clean result is valid.

## Files

- `docs/qa/computer-gave-up-1228.png`
- `src/game/app/ai-concede-reading.ts`
- `src/game/app/arcade-results-view.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/board-result-card.ts`
- `src/game/app/gave-up-note.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-fight-runner.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-bonus.ts`
- `src/game/app/tour-model.ts`
- `src/game/app/bonus-stage-view.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`
- `src/game/app/bonus-stage-view.dom.test.ts`
- `ideas/done/tour-bonus-story-1228.md`

## Progress

- DONE slice: every case tried; three faults reproduced with tests and fixed.

## Outcome

Tests: `src/game/app/tour-bonus-leave.dom.test.ts`, `src/game/app/bonus-stage-view.dom.test.ts`.

| Case | Verdict |
|---|---|
| Leave or reload between the knockout and the result screen, third or sixth win | Fixed: the win was kept and the stage skipped for good; Resume now plays it, then the next stage |
| Reload during a Bonus Stage, or Escape or Back out of it | Fixed, same fault: the stage starts again from the top on return |
| Reward once | Right: the run stops owing the stage before the medal is written; no second medal on return |
| Continue pressed twice | Right: it only shows the next card again |
| Tab hidden while the stage runs | Right: the timer holds, with no burst afterwards |
| Stage opening while the window is already out of focus | Fixed: the timer ran unwatched; it now opens paused |
| Storage that throws | Right: the stage plays, the card says the medal was not saved, the tour goes on |
| Picture that fails to load | Right by reading: the stage has none, the other pictures are CSS backdrops and no button waits for one |
| Stage card and versus splash left or reloaded | Right (`src/game/app/tour.dom.test.ts`, `src/game/app/tour-leave.dom.test.ts`) |
| Defeat card, ending and Game over screens reloaded or left | Right (`src/game/app/tour-full-run.dom.test.ts`); a defeat before its result screen stays forgotten |
| A version 1 saved run, resumed and then reloaded | Fixed: it was saved as version 2 without a roster and then refused as unreadable |

Choices:

- The stage stays owed until it ends, so it can be left and started again; its medal is given once.
- New tour keeps it owed until Start tour replaces the run.

Left as it is:

- The Bonus Stage after the ninth win is still skipped by leaving before it ends: a return opens the ending, as
  `src/game/app/tour-leave.dom.test.ts` requires, and there is no next fight to hold the stage for.
- A stage skipped before this change is not offered again: the old save does not say whether it was played.

Unproven: no browser run, so no real reload, tab switch, window focus or failed picture.
