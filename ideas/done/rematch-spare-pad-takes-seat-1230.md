---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Two players: Restart with a pad out hands that player's hero to a spare pad

## Goal

Two players and a third, spare gamepad. One player's pad is unplugged or dies, then Restart or Rematch is used. The new fight
gave that player's seat to the spare, and their own pad stayed dead after it was plugged back in.

## Files

- `src/game/platform/input/pad-select.ts`

## Outcome

The pads connected beside a seat are kept with the seat, so the next fight still knows the spare was there all along.
Test: `src/game/app/two-player-rematch-seats.dom.test.ts` (failed first). Fake pads only: no browser run, no real pads.
