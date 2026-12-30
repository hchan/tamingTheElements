---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# An Online knockout that is out of step is not a result

## Goal

Check what an Online fight writes to the stored record: nothing for a fight whose two games stopped agreeing.

## Files

- `src/game/scenes/arena-match-end.ts`
- `src/game/scenes/arena-match-end-desync.test.ts`
- `docs/qa-regressions/2026-12-30-online-desync-knockout-recorded.md`

## Outcome

One fault. When the opponent's final hash was already in, the update that stepped our knockout also found the desync,
and the knockout was still counted: the Online record took a win or loss and the result words covered the out-of-step
line. `detectMatchEnd` now reports no end for a desynced session. Test: `src/game/scenes/arena-match-end-desync.test.ts`
(8 cases fail on the old code).

Not fixed: the side that ends first, and learns of the difference afterwards (late hash, or the service's "disagreed"),
keeps what it already recorded. Not proven: no browser run and no real match.
