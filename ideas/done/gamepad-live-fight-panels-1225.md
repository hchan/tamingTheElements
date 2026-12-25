---
status: done
added: 2026-12-24
priority: medium
class: bug
sim: no
size: M
---

# Gamepad only: everything shown over a live fight can be used

Items 1, 2, 3, 4 and 8 of `ideas/brainstorm/gamepad-screens-leftovers-1224.md`: the Practice and drill cards, the lesson
text, leaving an online match, the Training panel and the pause hint.

## Outcome

All five claims were true in the code.

- Practice and drill cards: every pad button is a fight button, so the way is Start, then "Skip practice" / "Skip drill" / "Back to ..." in the pause dialog.
- Lesson cards: once a pad is pressed, a line names the slot's button and that way out.
- Online: Start opens a "Leave the match?" prompt (Stay, or Leave twice). Nothing pauses and the pad is still read by the fight, so the d-pad and A used in the prompt also move and attack.
- Training: "Training options" in the pause dialog hands the menu keys to the panel with the fight held; B or "Back to pause menu" returns.
- Pause hint: names the pad button once a pad is pressed.
- Found on the way: a hit after the last lesson hid the Done card for good. Fixed.

Tests (each fails with its fix reverted): `src/game/app/pad-live-fight.dom.test.ts`, `src/game/app/tutorial-pad.dom.test.ts`.

Seen in a real browser with an imitated pad (temporary Playwright spec, never committed; 3 passed): the lesson card names the button,
"Skip practice" and "Training options" are reached in the pause dialog, and Start opens the online Leave prompt while the match goes on.

Not proven: no real gamepad was tried.
