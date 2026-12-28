---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Leaving an Online fight does not dodge the loss on the leaver's record

## Goal

A player who leaves a running Online fight (Leave, browser Back, closing or reloading the page) is credited with nothing, while the
player who stayed records a win. The same happens to a result that is decided when the player leaves in the beat before the result
screen. Both should be on the leaver's own rating and win/loss count.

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
