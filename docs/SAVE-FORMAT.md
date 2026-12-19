# Save format

Code: `src/core/save/`. Validation uses `valibot`.

## v0 (legacy)

Whatever the Crafty game stored: `chapter`, `garrisonSortOrder`, `difficulty`, `displaySettings`, `garrison[]`
(`id`, `experience`, `characterName`, `createdTime`, `lastModifiedTime`), `createdTime`, `lastModifiedTime`,
optional `completeTime` and `params`. Settings may be numeric strings. No version field.

## v1

A v0 superset: the same top-level fields with numbers normalised, plus `schemaVersion: 1` and `savedAt`.
Unknown fields are preserved so the legacy game can still read a v1 save.
Historic: the live version is v2 (below); v1 is only a migration input.

- `Number()` normalisation with a whitelist fallback: `garrisonSortOrder`, `difficulty` and `displaySettings`
  must be one of the known preset values (`src/core/data/settings.ts`), else the default; `chapter` must be a
  non-negative integer, else 0.
- `savedAt` is copied from `lastModifiedTime` (0 if absent); core never reads a clock.

### Optional accessibility fields (no version bump)

Added after v1 shipped as optional fields, which the v1 schema already allows (`looseObject`), so the schema version did not change
and existing saves and fixtures migrate and round-trip unchanged (`src/core/save/migrate.test.ts#accessibility fields are optional`).
Absent means the default; a value of the wrong type is ignored on read, never an error.

| Field | Type | Absent means |
|---|---|---|
| `reduceMotion` | boolean | follow the OS `prefers-reduced-motion` |
| `highContrast` | boolean | follow the OS `prefers-contrast: more` |
| `keyBindings` | `{ [action]: string[] }` of `KeyboardEvent.code` values | the default bindings |

Retired: `turnServer` (the old WebRTC TURN relay setting, which could hold a password). Nothing reads it; an old save still loads it as an unknown key and the next Settings save drops it (`applySettings` in `src/ui/screens/settings.ts`). Tests: `src/ui/screens/settings.dom.test.ts`, `src/core/save/migrate.test.ts`.

Settings writes `reduceMotion`/`highContrast` only when the choice differs from the OS value; the Key Bindings screen
writes `keyBindings` only when it differs from the defaults. `parseBindings` drops unknown actions, reserved or malformed
codes and duplicates, and refills empty actions from the defaults when the default key is free (otherwise the action stays unbound). See [ACCESSIBILITY.md](ACCESSIBILITY.md). The stored record also carries a version marker, `_v: ['2']` (not an action, so no schema bump):
a record without it is from before the 2026-12-12 hotkey remap, and `migrateBindings` (run by `parseBindings`) replaces every action whose list equals its old default with the new default,
keeps custom lists, and lets custom keys win collisions; `bindingsToSave` always writes the marker. A change
that needs a different shape (not just a new optional field) must bump `schemaVersion` and add a migration.

## v2 (current)

v1 plus `ladder` (a ladder record, `newLadderRecord()`) and `tourClears` (0 on migration). `SAVE_SCHEMA_VERSION = 2` in
`src/core/save/v2.ts`; migration in `src/core/save/migrations/v1-to-v2.ts`. A v1 save loads and is written back as v2.

## Storage (`src/game/platform/storage/`)

`createSaveStore` (`create-save-store.ts`) picks IndexedDB when available, else localStorage. IndexedDB database `tte` (v1) has stores
`saves` (slot `"main"`), `backups` (autoIncrement, last 5 kept) and `meta`. Schema changes go in the `upgrade`
switch, one case per old version. A save writes the `backups` record and the `saves` slot in one transaction.
On first run an existing localStorage save is imported (v0 migrated, raw copy backed up). Every save is also
mirrored to localStorage as a best-effort convenience copy for menus (IndexedDB holds the truth; `mirrorSave` in `idb-save-store.ts`). `requestPersistence()` calls
`navigator.storage.persist()` once; the app calls it after the first capture or level-up, not before.

## `migrate(raw)`

Returns a result, never throws.

| Input | Result |
|---|---|
| null or non-object | ok, `newEmptyState()` (`chapter: 0`, `displaySettings: 1.6`, the Largest preset) |
| no `schemaVersion` (v0) | ok, migrated v0 to v1 to v2 |
| `schemaVersion: 1` | ok, migrated to v2 |
| `schemaVersion: 2` | validated; `{kind: 'invalid'}` error on failure |
| `schemaVersion` > 2 | error `{kind: 'future-version', version}` |

`migrate` is idempotent.
