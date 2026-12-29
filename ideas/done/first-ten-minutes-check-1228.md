---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# The first ten minutes as a new player, after the playable hero change

Walked the game in a browser at 1280x720 with empty storage, by keyboard and by mouse (World Tour pick, stage card, win, Bonus
Stage, loss, Continue, give up, reload, Main Menu and back, Versus against the computer and with a friend), looking for dead ends,
wrong words, lost focus and lost progress.

## Files

- src/game/app/bonus-stage-view.ts
- src/game/app/tour.ts
- src/game/app/tour-bonus.ts
- src/game/app/tour-full-run.dom.test.ts
- src/game/app/tour.dom.test.ts
- src/ui/styles/main/03-main-menu.css
- src/ui/styles/help.css
- tests/repo/menu-hover-text-css.test.ts

## Outcome

Three faults fixed, each with a test seen failing first.

1. The Bonus Stage opened with the focus on its heading, so Enter did nothing and the timer ran out with no reward. The first
   target now has the focus and the instructions are read with it. Test: `src/game/app/tour-full-run.dom.test.ts`.
2. The resume, defeat and game over cards drew their first action in gold, like a chosen button, but the focus was on the
   heading and Enter did nothing. That action now has the focus. A key already on its way when the card appears is ignored,
   so a mashed Enter after a lost fight does not spend a continue. Test: `src/game/app/tour.dom.test.ts`.
3. Under the mouse, main menu buttons and the Help page links turned their words dark red on the dark fill. They stay white.
   Test: `tests/repo/menu-hover-text-css.test.ts`.

Not covered in a browser: a tour ended by running out of continues (the dom tests cover it) and a full nine stage win.

Recorded, not changed: the versus splash says "tap to skip" on a desktop (a click does skip it).
