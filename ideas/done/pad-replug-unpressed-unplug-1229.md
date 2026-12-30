---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A replugged gamepad that drops again before a press does not pause

## Goal

A player's pad comes back under another `Gamepad.index`, the fight is resumed without a press on it, and it goes again:
the fight ran on with nobody on that hero. It should pause, as the first time.

## Files

- `src/game/scenes/arena-input.ts`

## Outcome

A seat that moves from an unplugged pad's number to a new one takes what was known of it along. Test:
`src/game/scenes/arena-input-pad-loss.test.ts` (one and two players, failed first). No real pads, no browser run.
