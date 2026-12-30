---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# keys-hint-under-graphics-notice-1230

The graphics context lost at the start of a two-player fight: the line naming both players' controls went on counting under
"The graphics stopped." and had faded by the time the picture was back.

## Outcome

The line's time stands still under the notice and starts again in full afterwards, as the first-fight card's does; both now
use `app/uncovered-timer.ts`. Test: `src/game/app/arcade-keys-hint-covered.dom.test.ts` (2 of 3 cases failed first). No
browser run.

## Files

- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/uncovered-timer.ts`
- `src/game/app/first-run-hint.ts`
