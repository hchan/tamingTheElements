---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The next World Tour stage card waits for mashed presses to stop

## Goal

After a won fight the next stage card appears by itself with Fight focused. Space and Enter are attack keys, so a player
still mashing them started the next fight without reading the card, and a further Enter skipped the versus splash.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-bonus.ts`
- `src/game/app/tour-stage-settle.dom.test.ts`

## Outcome

Confirmed by `src/game/app/tour-stage-settle.dom.test.ts` (Enter and Space), which failed before the fix. After a fight or a
Bonus Stage result, Fight ignores Enter, Space, A and B until they have rested half a second. The stage card reached from the
team picker, Resume or the defeat card's Continue is unchanged.

Not proven: no browser run and no real gamepad.
