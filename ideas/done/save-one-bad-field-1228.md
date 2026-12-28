---
status: done
class: bug
added: 2026-12-28
priority: high
size: small
sim: no
---
# A save with one damaged value now keeps the rest, and the game says what was reset

## Goal

One bad value (a display size, a difficulty, a key binding, one garrison member) makes the whole save invalid. The player is sent
back to an older backup, or gets an empty start when no backup is good. Reset only the damaged value, keep everything else, and
say in one plain sentence what was reset.

## Files

- `src/game/platform/storage/repair-save.ts`
- `src/game/platform/storage/repair-save.test.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/idb-save-store.test.ts`
- `src/game/platform/storage/local-save-store.ts`
- `src/game/platform/storage/local-save-store.test.ts`
- `src/game/platform/storage/save-store.ts`

## Progress

- DONE slice: repair the stored save before falling back to a backup.

## Outcome

With IndexedDB an invalid stored save is now handled in this order:

1. Only settings or bookkeeping are bad: they are reset and the live save is kept.
2. Progress is bad: the newest good backup is restored, as before.
3. No good backup: the bad values are reset and bad heroes dropped, the rest kept.
4. Nothing of the game is left (no usable chapter and no garrison list) or the version is unreadable: the error, as before.

Before a save with less progress overwrites the live record, that record is set aside in the database (`meta` store), or under its
own localStorage key without IndexedDB. A save from a newer version and an imported file are refused as before. Without IndexedDB
there are no backups, so the store goes from the stored save straight to the repair.

Test: `src/game/platform/storage/idb-save-store.test.ts` (on the old store, a damaged display size sends chapter 4 back to 3, and
with no backup the load fails), with `src/game/platform/storage/repair-save.test.ts` and
`src/game/platform/storage/local-save-store.test.ts`.

Unproven:

- No browser run, so the notice was not seen on screen.
- Nothing reads the set-aside copy; getting it back needs the browser's developer tools.
- When the live record is missing or not a record at all, backups are still used only when they are fully valid.
- A save whose heroes were all dropped keeps its chapter, a state the game itself never writes; no screen was tried with it.
