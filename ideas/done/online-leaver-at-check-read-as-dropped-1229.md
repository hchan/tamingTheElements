---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A player who leaves while the games are being checked is no longer shown as a dropped connection

## Goal

One side can have the arena up while the other still reads "Checking that both games match...". If the second then pressed Leave,
Back or closed the page, the first read "Your opponent's connection dropped. Waiting for them..." in a stopped fight until the
service gave the leaver up, although their leaving word had arrived.

## Files

- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-leave-lost-1228.dom.test.ts`

## Outcome

With their leaving word in and no fight of theirs ever received, the screen says "Your opponent left." at once and takes a new
connection, so Play again is not answered "busy". No win or loss. Test: `src/game/app/online-leave-lost-1228.dom.test.ts`
(both new cases failed before). Real relay rules and real screens in the DOM; no browser or live relay run.
