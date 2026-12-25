---
status: done
added: 2026-12-24
priority: medium
class: bug
sim: no
---

# Gamepad only: can every screen be used, and does the text say what happens?

Walk every screen as a player who has only a gamepad (standard mapping). Fix at most five faults, the ones a player hits first,
each with a test that fails without the fix. The rest goes to `ideas/brainstorm/gamepad-screens-leftovers-1224.md`.

## Outcome

Four faults fixed. No `src/core` change. A temporary Playwright spec (never committed) with a stubbed pad
and no keyboard went menu, Versus, fight, pause, quit, Settings, Board in a real browser and passed. No real pad was tried.

- **No gamepad menus.** A pad could not move through any menu, dialog or results page. The d-pad or stick now moves, A chooses, B goes back, LB and RB step through every control. It stands down during a fight, on the Board and while a button is being rebound. Help lists it. Tests: `src/ui/pad-nav.dom.test.ts`, `src/game/app/pad-nav-screens.dom.test.ts`, `src/ui/screens/pad-bindings-section.dom.test.ts`.
- **Versus picker.** Controls past the hero grid were out of reach, and the d-pad and A kept moving the hero cursor. Test: `src/game/app/pad-nav-screens.dom.test.ts`.
- **A pad unplugged mid-fight** left the fight running; it now pauses. Test: `src/game/scenes/arena-input-pad-loss.test.ts`.
- **Start still held from the picker** paused the new fight. Test: `src/game/input/keyboard-agent.test.ts`.

Review follow-ups, also fixed:

- An idle pad falling asleep paused a keyboard player's fight. Test: `src/game/scenes/arena-input-pad-loss.test.ts`.
- On the two-player picker, Player 2's pad took over the menus when Player 1's went away; menu keys stayed live while a fight loaded; and the page was queried every frame with no pad. Tests: `src/ui/pad-nav-pads.dom.test.ts`.
- With Pause rebound to A or B, that button always resumed from the pause dialog. Test: `src/game/input/keyboard-agent.test.ts`.
