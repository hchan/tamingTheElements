---
status: done
added: 2026-11-30
---
# Storage availability probes test

Test-only: cover `idbAvailable` and `browserStorage` with the global present, null, undefined and throwing on access, in `src/game/platform/storage/idb-save-store.test.ts` and `local-save-store.test.ts`. Globals restored after each test. No source change.
