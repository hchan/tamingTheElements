---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A World Tour fight won at the knockout is kept even if the player leaves before the result screen

## Goal

Try each leaving moment with the real tour modules and fake storage: reload or tab close between the knockout and the result screen,
on a result screen before Continue, Back or Escape there, Continue pressed twice, leaving after a retry, leaving mid-fight, and
reloading after the last stop, including a save still in flight. Fix only faults a player would notice.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-arena.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/launch.ts`
- `src/game/app/tour-leave.dom.test.ts`
- `src/game/scenes/arena-decided.dom.test.ts`
- `ideas/done/tour-leave-anytime-1228.md`

## Progress

- DONE slice: every moment tried; one fault, at the knockout, reproduced with tests and fixed.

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
- Daily Challenge, Ladder and Survival (the Challenges card) still store their result when the card returns, so the same 1.6 s beat
  can drop one of their results. Read from code, not tried.

Unproven: no browser run, so no real reload or tab close. "Save still in flight" is a second screen in the same page, and a store
whose load or save never finishes; no browser cut off an IndexedDB write. Two tabs are out of scope.
