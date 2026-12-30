---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Two pads both lost: the one that wakes first can take the other player's hero

## Goal

Both pads unplugged or asleep, and Player 2's comes back first. A browser gives it the lowest free number, Player 1's, and
Player 1's seat took it by number alone, although the pads are different models.

## Files

- `src/game/platform/input/pad-select.ts`

## Outcome

A pad of the other side's model on a side's old number goes to the other side. Two pads of one model still cannot be told
apart. Test: `src/game/platform/input/pad-select.test.ts` (failed first). No real pads, no browser run.
