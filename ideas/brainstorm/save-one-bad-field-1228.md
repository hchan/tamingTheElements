---
status: idea
class: bug
added: 2026-12-28
priority: high
size: small
sim: no
---
# One damaged value in a save no longer costs the player their recent progress

## Goal

One bad value (a display size, a difficulty, a key binding, one garrison member) makes the whole save invalid. The player is sent
back to an older backup, or gets an empty start when no backup is good. Reset only the damaged value, keep everything else, and
say in one plain sentence what was reset.

## Files

- `src/game/platform/storage/repair-save.ts`
- `src/game/platform/storage/repair-save.test.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/idb-save-store.test.ts`

## Progress

- OPEN slice: repair the stored save before falling back to a backup.
