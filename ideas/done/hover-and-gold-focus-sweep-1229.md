---
status: done
added: 2026-12-29
priority: medium
sim: no
class: bug
---

# Hovered words stay readable and gold actions hold the keyboard, on every other screen

Commit 4125d0a7cd fixed two faults on the World Tour cards, the main menu and the Help page links: words unreadable under the
mouse, and a gold action drawn as chosen while the keyboard is elsewhere. Sweep all other screens for the same two.

## Outcome

- The Challenges card now opens with the keyboard on the gold Daily Challenge. `src/game/app/tour.dom.test.ts`
  `src/game/app/tour.fight-wiring.dom.test.ts`
- The idle Online screen now opens with the keyboard on the gold "Find an opponent". Presses in
  the first half second are ignored, as on the World Tour cards, so a double press on the menu's Online starts no search.
  `src/game/app/online-quick-view.dom.test.ts`
- Giving up from the pause menu no longer takes the keyboard off the next screen a frame after it appears.
  `src/game/a11y/pause-dialog.dom.test.ts` (not confirmed in a browser on its own path)
- Online, after Ready: the keys rest on the heading, so a second press no longer presses Leave, which gives the match up.
  `src/game/app/online-quick-focus.dom.test.ts`
- Online, after "Show open games": the keys go to the list, not to "Find an opponent".
  `src/game/app/online-quick-focus.dom.test.ts` `src/game/app/online-quick-live.dom.test.ts`
- Online result: the finished arena no longer keeps its invisible fight buttons as Tab stops. Versus and World Tour remove
  the whole battle when they show the result, so they never had this. `src/game/app/online-quick-focus.dom.test.ts`
- No other unreadable hover words found. Versus setup, team pickers, Garrison and Help headings keep their recorded focus.

## Files

`src/game/app/tour-bonus.ts`
`src/game/app/settle-presses.ts`
`src/game/app/online-quick-view.ts`
`src/game/app/online-quick-live.ts`
`src/game/a11y/pause-dialog.ts`
`src/game/app/tour.dom.test.ts`
`src/game/app/tour.fight-wiring.dom.test.ts`
`src/game/app/online-quick-view.dom.test.ts`
`src/game/app/online-quick-focus.dom.test.ts`
`src/game/app/online-quick-live.dom.test.ts`
`src/game/a11y/pause-dialog.dom.test.ts`
