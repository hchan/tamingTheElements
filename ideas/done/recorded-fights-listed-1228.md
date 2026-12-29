---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A recorded Versus fight is saved the moment it is decided

## Goal

With "Record Versus playtests" on, every finished Versus fight is in the replay viewer's recent list. A temporary browser
test finished a fight, loaded `#replay` and found the list empty.

## Cause

The replay was stored in the launch's `onEnd`, which the Arena calls 1.6 s after the deciding knockout, behind the K.O.
banner. A reload, a closed tab, a Back press or a join-in during the banner destroys the scene, clears that timer and loses
the fight. The browser test left the page inside that window. It now stores in `onDecided`, once; `onEnd` hands the same
replay to the results screen.

## Files

- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-replay-kept.test.ts`

## Outcome

`src/game/app/arcade-replay-kept.test.ts` plays whole fights (1v1, 2v2, 3v3, two players on one computer in 1v1 and 3v3,
and a handicap) into the real replay store on a fake IndexedDB: each is listed when decided, passes the viewer's
validation and plays to its end with matching hashes. It also checks that one fight is stored once, and that rematches are
stored separately, newest first, up to the cap of five. Its six saved-when-decided cases fail on the old
`arcade-setup.ts`.

Giving up, and a computer that gives up, still save no replay, on purpose. A page left within the few milliseconds the
IndexedDB write takes can still lose the fight.
