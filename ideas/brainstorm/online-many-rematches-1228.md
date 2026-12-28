---
status: idea
added: 2026-12-28
priority: high
size: small
sim: no
---
# Playing many Online fights in a row in one page stays healthy

## Goal

A player who rematches again and again in one page (about 6 fights) sees every fight start and end as the first one did: nothing
grows with each fight (listeners, timers, sockets, games, graphics contexts, sound nodes, page nodes), nothing from the last
fight shows in the next, and no rematch hangs. Count these per fight and fix what a player would notice. A clean result is valid.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-rematch.ts`
- `src/game/app/online-ladder.ts`
- `src/game/app/online-chat.ts`
- `src/game/app/online-many-rematches.dom.test.ts`
- `tests/e2e/online-many-rematches.spec.ts`
