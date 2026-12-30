---
status: done
class: bug
added: 2026-12-30
priority: medium
size: small
sim: no
---

# Damaged medals and records are said to the player and kept before being written over

## Goal

A damaged saved Bonus Stage medal count read as zero with nothing said, and the next medal wrote over it. The Survival best,
Daily Challenge results and Ladder climb did the same. The World Tour run and Board game already say so, and are unchanged.

## Files

- `src/game/platform/storage/set-aside.ts`
- `src/game/app/bonus-stage-store.ts`
- `src/game/platform/survival-best.ts`
- `src/game/platform/daily-challenge-record.ts`
- `src/game/platform/climb-record.ts`
- `src/game/app/damaged-records.dom.test.ts`

## Outcome

Each of the four records now raises the storage notice when its stored text is damaged, and copies that text to its own key
plus `.damaged` before anything can write over it. Sound values beside a damaged one are still read, as before. Test:
`src/game/app/damaged-records.dom.test.ts`.

Unproven: no browser run, so the notice was not seen on screen. Nothing in the game reads the copy back. The list of finished
Bonus Stages (`tte.tour.bonus.paid`) is bookkeeping and is still read as empty when damaged.
