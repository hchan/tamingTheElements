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
- The idle Online screen now opens with the keyboard on the gold "Find an opponent". So a quick second Enter on the main
  menu's Online starts a search, which Cancel stops. `src/game/app/online-quick-view.dom.test.ts`
- Leaving a fight from the pause menu (Give up, Quit to menu) no longer takes the keyboard off the next screen a frame after
  it appears. `src/game/a11y/pause-dialog.dom.test.ts` (not confirmed in a browser on its own path)
- No other unreadable hover words found. Versus setup, team pickers, Garrison and Help headings keep their recorded focus.

## Files

`src/game/app/tour-bonus.ts`
`src/game/app/online-quick-view.ts`
`src/game/a11y/pause-dialog.ts`
`src/game/app/tour.dom.test.ts`
`src/game/app/tour.fight-wiring.dom.test.ts`
`src/game/app/online-quick-view.dom.test.ts`
`src/game/a11y/pause-dialog.dom.test.ts`
