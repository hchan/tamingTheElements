---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# SAVE-FORMAT.md constants pinned to code

No test checked `docs/SAVE-FORMAT.md` against code. `tests/repo/save-format-doc-consts.test.ts` pins three claims: IndexedDB database `tte` (v1) vs `DB_NAME`/`DB_VERSION` in `idb-save-store.ts`, `_v: ['2']` vs `BINDINGS_VERSION` in `bindings.ts`, and `SAVE_SCHEMA_VERSION = 2`. `DB_VERSION` and `BINDINGS_VERSION` stay un-exported; the test matches the source text.
