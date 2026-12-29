---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# A chosen partner stays chosen, mirror loading cards say who is who, blank names are refused and a replay can restart.

## Files

- `src/ui/screens/roster-view.ts`
- `src/ui/screens/roster-view-sizes.dom.test.ts`
- `src/game/app/vs-montage-wire.ts`
- `src/game/app/vs-montage-play.ts`
- `src/game/app/vs-montage-wire.dom.test.ts`
- `src/game/app/arcade-versus.ts`
- `src/ui/styles/vs-montage.css`
- `src/game/app/display-name.ts`
- `src/game/app/display-name-scripts.dom.test.ts`
- `src/game/platform/input/bindings.ts`
- `src/game/platform/input/bindings-labels.test.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-viewer.dom.test.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/ai-concede-match.test.ts`
- `ideas/done/more-small-leftovers-closed-1228.md`

## Outcome

Fixed, each test seen failing without its fix. No browser run.

- A partner chosen before a smaller team size is no longer "Suggested" again:
  `src/ui/screens/roster-view-sizes.dom.test.ts`.
- A mirror Versus loading card says You and Computer, or Player 1 and Player 2: `src/game/app/vs-montage-wire.dom.test.ts`.
  Not yet seen in a real browser.
- Online names with letters that draw nothing (U+3164 and the other Hangul fillers) are refused:
  `src/game/app/display-name-scripts.dom.test.ts`.
- `IntlRo`, `IntlYen`, media, volume and launch keys have readable names:
  `src/game/platform/input/bindings-labels.test.ts`.
- The replay viewer has a Restart button: `src/game/app/replay-viewer.dom.test.ts`. The bar's wrapping at 1280x720 has not
  been seen in a real browser.

Not changed:

- Result card: the winner's art has been about twice the loser's since `result-and-defeat-screens-1227`
  (`src/ui/screens/result-winner-size.dom.test.ts`, `tests/repo/result-and-tour-cards-css.test.ts`).
- Ghost row date: the local date is on purpose, the day the player saved it (`src/game/app/ghost-label-local-day.test.ts`).
  The Daily uses UTC so that everyone gets the same challenge.
- Survival text: right. Later rounds refill to full life (`resetRound` in the arcade round system); only the match start
  takes the carried life.

Follow-up: a fight the computer gives up now reports the life left, like a finished one
(`src/game/app/ai-concede-match.test.ts`). No player saw this as a fault: Tour and Survival fights are launched by
`src/game/app/tour-arena.ts` without `aiConcede`, so the computer cannot give up there (only Versus and the Board).

Seen on the way, not fixed: `IntlBackslash` still shows as its code name until the browser says what that key prints.
