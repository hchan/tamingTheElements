---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Tour cards and first steps

The cards between World Tour fights and a new player's first steps say what is true and do not end a run by accident. Items 2 to
5 of `first-visit-leftovers-1224` and item 9 of `gamepad-screens-leftovers-1224`.

## Outcome

- **Menu pointer:** a new player sees "New here? Practice teaches the moves." under the five entries, which are unchanged. It goes
  for good once a lesson is opened or finished, a Versus or World Tour fight is won, or the save already holds a tour clear.
  Online wins do not count (the online files were held by others); `arcade-setup.ts` was claimed by another builder, so the win
  is recorded in `tour-arena.ts` and `arcade-versus.ts`. Tests: `src/ui/screens/main-menu.dom.test.ts`,
  `src/game/platform/practice-pointer.dom.test.ts`, `src/game/app/tour-arena.test.ts`,
  `src/game/app/arcade-practice-pointer.dom.test.ts`.
- **Defeat with no continues:** the button reads "See results". Test: `src/game/app/tour-cards.dom.test.ts`.
- **Give up with continues left:** asks twice, in the pause menu's words. Tests: `src/game/app/tour-cards.dom.test.ts`,
  `src/game/app/tour.dom.test.ts`.
- **"You won" after a stage:** not changed. The arena's match card already says "YOU WIN" with the final rounds and is held before
  the next card (`src/game/hud/round-result.ts`, `src/game/scenes/arena-match-end.ts`).
- **Versus splash with a gamepad:** A skips it, and the hint names A while a pad is connected. Test:
  `src/ui/screens/tour-splash-pad.dom.test.ts`.

Seen in a real browser (temporary Playwright spec, never committed): the cards, the second press on Give up, A on the splash, and the
menu line before and after a won fight. The first run found the title screen 25 px too tall at 1280x720 with the line showing; the
crest is smaller there now, and `tests/e2e/all-screens-fit-viewport.spec.ts` passes. No real gamepad was tried.
