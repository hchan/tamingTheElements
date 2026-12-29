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
the fight. The browser test that found the empty list is gone, so that it left the page inside that window is the likely
explanation, not a measured one. The launch now stores in `onDecided`, once; `onEnd` hands the same replay to the results
screen.

## Files

- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-replay-kept.test.ts`

## Outcome

`src/game/app/arcade-replay-kept.test.ts` plays whole fights (1v1, 2v2, 3v3, two players on one computer in 1v1 and 3v3,
and a handicap) into the real replay store on a fake IndexedDB: each is listed when decided, passes the viewer's
validation and plays to its end with matching hashes. It also checks that one fight is stored once, and that rematches are
stored separately, newest first, up to the cap of five. Its six saved-when-decided cases fail on the old
`arcade-setup.ts`.

One temporary browser case (long gate, removed after its run) passed on the PC on 2026-12-28: a recorded fight on Hard was
stored before the results screen was up, the page was left, and `#1` in the list played to "Replay finished" at the same
tick. It was not run against the old code.

Giving up, and a computer that gives up, still save no replay, on purpose. A page left within the few milliseconds the
IndexedDB write takes can still lose the fight.
