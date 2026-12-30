---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# In Firefox a Space from the fight does not press a new screen's button

## Goal

Firefox clicks a button on Space's keyup and takes no notice of a cancelled keydown, so the half-second rest of
`settlePresses` did not hold back a held or mashed Space.

## Files

- `src/ui/settle-presses.ts`
- `src/game/app/settle-presses.dom.test.ts`

## Outcome

The keyup of a Space is now cancelled unless its keydown was accepted by the button. Test:
`src/game/app/settle-presses.dom.test.ts` (models the keyup click; failed before the fix).

Not proven: no Firefox run; the keyup click comes from knowledge of Firefox, not from watching it.
