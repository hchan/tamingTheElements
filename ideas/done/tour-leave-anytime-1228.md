---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# World Tour wins and Daily Challenge, Ladder and Survival results are kept even if the player leaves before the result screen

## Goal

Try each leaving moment with the real tour modules and fake storage: reload or tab close between the knockout and the result screen,
on a result screen before Continue, Back or Escape there, Continue pressed twice, leaving after a retry, leaving mid-fight, and
reloading after the last stop, including a save still in flight. Fix only faults a player would notice.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-arena.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/launch.ts`
- `src/game/app/tour-leave.dom.test.ts`
- `src/game/scenes/arena-decided.dom.test.ts`
- `ideas/done/tour-leave-anytime-1228.md`

## Progress

- DONE slice: every moment tried; one fault, at the knockout, reproduced with tests and fixed.
- DONE slice: the same fault in Daily Challenge, Ladder and Survival reproduced with tests and fixed.

## Outcome

Tests: `src/game/app/tour-leave.dom.test.ts`, `src/game/scenes/arena-decided.dom.test.ts`.

The fault: the result was stored when the result screen came, 1.6 s after the knockout. A reload, tab close or Back in that beat
(the match card already saying who won) lost the won fight, and at the last stop the whole tour and its clear. The arena now
says who won at the knockout, and the tour stores a win then. The screens come as before.

| Moment | Saved | Found on return | Verdict |
|---|---|---|---|
| Reload or close between knockout and result screen, win | Next stage, or the won tour | Resume at the next stage, or the ending | Fixed |
| Same, defeat | Nothing | The same fight again, no continue spent | Left: same as leaving mid-fight |
| Stage card, before Fight | Run at that stage | Resume | Right |
| Defeat card, before Continue; Back or Escape there | Defeat, continues unchanged | Resume shows the defeat card | Right (`src/game/app/tour-full-run.dom.test.ts`, `src/game/app/tour.dom.test.ts`) |
| Bonus Stage result, before Continue | Medal and next stage | Next stage card, medal once | Right |
| Continue pressed twice | One continue spent | One retry | Right |
| Retry, then leave | Continues and retries | The same eased fight | Right |
| Leave mid-fight | Run as before the fight | The same fight | Right (`src/game/app/tour-full-run.dom.test.ts`) |
| Last stop, then reload | Won run; clear counted once | Ending again | Right (`src/game/app/tour-full-run.dom.test.ts`) |
| Clear counter still being written when the player leaves | Note kept until written | Counted once | Right (`src/game/app/tour-clears.dom.test.ts`, the new test) |

Left as they are:

- Leaving during a Bonus Stage, or in the beat after a third or sixth win, keeps the won stage and skips the Bonus Stage: its medal
  is given only when it ends.

### Challenges (Daily Challenge, Ladder, Survival)

All three lost a result in the same beat (tests failed before the fix). Each is now stored at the knockout, once; the card
that follows says what it said before. The Daily time is taken at the knockout.

| Mode | Win | Defeat (a draw counts as one, as before) |
|---|---|---|
| Daily Challenge | Day's result stored | Stored too: the card would have shown it, and any win or longer defeat replaces it |
| Ladder | Rung up | Rung down: "a loss drops you one", so reloading must not replay the rung |
| Survival | Streak counts the round | Nothing to add: the streak is already stored, and the run lives only in the page, so a reload ends it |

- "New best!" in Survival: the best from before the run is pinned when a round starts, not read after the round is stored.
- Restart: these fights have no Restart button, and the pause menu does not open after the knockout. Give up ends the fight
  without a knockout beat and stores once, with the card.
- Back in the beat: the screen is gone, and its late knockout or result stores nothing more.
- The knockout and the result card take win, defeat or draw from the same match end (tested for all three).
- A won fight also ends the main menu's pointer for new players at the knockout.
- Leaving a Ladder or Daily fight before the knockout still costs nothing, as before.

Unproven: no browser run, so no real reload or tab close. "Save still in flight" is a second screen in the same page, and a store
whose load or save never finishes; no browser cut off an IndexedDB write. Two tabs are out of scope.
