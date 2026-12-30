---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The Practice and drill done card waits for mashed presses to stop

## Goal

The last lesson ends in the middle of a fight and the done card gives its Back button the focus. Space and Enter are attack
keys, so the next mashed press left the screen before the card could be read.

## Files

- `src/game/app/tutorial.ts`
- `src/game/app/tutorial-done-settle.dom.test.ts`

## Outcome

Confirmed by `src/game/app/tutorial-done-settle.dom.test.ts` (Enter and Space), which failed before the fix, and by a
temporary browser check on the PC (one Space after the last lesson went to `#help` before, stayed on `#tutorial` after;
not committed, as it depends on timing). The button now uses the same half-second rest as the other result cards. Mouse
clicks, Tab and Escape are unchanged.
