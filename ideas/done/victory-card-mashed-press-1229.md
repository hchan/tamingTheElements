---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The World Tour victory card waits for mashed presses to stop

## Goal

The victory card gave Play again the focus without the guard the defeat, resume, game over and Bonus Stage result cards
have. Play again forgets the finished run and leaves the card.

## Files

- `src/game/app/tour-bonus.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-victory-settle.dom.test.ts`

## Outcome

Confirmed by `src/game/app/tour-victory-settle.dom.test.ts`, whose four cases (Enter, Space, gamepad A, and the Play Bonus
Stage button) failed before the fix. The focused button on the card now ignores Enter, Space, A and B until they have
rested half a second, the same as the other cards. Mouse clicks and Tab are unchanged.

Not proven: no browser run and no real gamepad.
