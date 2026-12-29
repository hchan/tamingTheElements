---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Team fights seen as a player would

## Goal

Look at 3v3 fights (life bars, names, bench pictures, tag order, entrances, round end, results) and fix what is visibly wrong.

## Outcome

Fixed: after a knockout ended a round, a faded portrait of the last knocked-out hero stayed beside the losing side's bench
pictures through the next round (seen in 1v1 and 3v3). `HudPortraits` now clears the bench pictures before it draws them.
Test: `src/game/hud/hud-portraits.test.ts` ("the arcade avatar clears last frame's bench pictures").

## Files

- `src/game/hud/hud-portraits.ts`
- `src/game/hud/hud-portraits.test.ts`
