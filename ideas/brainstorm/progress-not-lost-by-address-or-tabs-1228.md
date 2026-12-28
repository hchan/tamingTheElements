---
status: idea
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# Opening the new game address or finishing fights in two tabs no longer loses progress

## Goal

Two known ways a player can lose saved progress: opening `#newGame` directly replaces the save without asking, and two tabs
that save at about the same time drop one of the two results.

## Files

- `src/game/app/flow-screens.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/tour-clears.ts`
- `src/game/platform/storage/save-store.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/local-save-store.ts`
