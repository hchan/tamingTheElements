---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Leaving an Online fight puts the loss on the leaver's own record, and a decided result counts even if they leave early

## Goal

Before this, a player who left a running Online fight (Leave, browser Back, closing or reloading the page) had nothing recorded,
while the player who stayed recorded a win. A result already decided was also lost when the player left in the beat before the
result screen. Both belong on the leaver's own rating and win/loss count.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-logic.test.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-arena.ts`
- `src/game/app/online-links-kit.ts`
- `src/game/app/online-quick-kit.ts`
- `src/game/app/online-quick-record.idb.test.ts`
- `docs/ONLINE-CLIENT.md`

## Acceptance

Tests against the real IndexedDB save store, through two real Online screens, fail before the fix and pass after it. Leaving while
the opponent is away, or before their arena has started, records nothing.

## Outcome

Fixed; test `src/game/app/online-quick-record.idb.test.ts` (two real Online screens, real IndexedDB save store; 5 of its 8 cases
fail without the fix). A concede that can reach the opponent records a loss on the leaver; a closed or reloaded page leaves a note
(`tte.online.owedLoss`) that the next Online screen settles; an Online result is recorded at the knockout. No browser run: whether a
real browser delivers the concede while unloading is not proven here.
