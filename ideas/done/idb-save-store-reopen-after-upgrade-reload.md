---
status: done
priority: low
added: 2026-12-08
---

# idb-save-store: reopen after an upgrade-triggered close

`src/game/platform/storage/idb-save-store.ts` closes its connection in the `blocking` handler when a newer tab upgrades the DB, and clears `dbPromise` so the next call reopens.
The reopen asks for the old tab's own `DB_VERSION` (1), but the DB is now at a higher version, so `openDB` rejects with a VersionError and load/save return `ok:false` until the page is reloaded.
This is pinned by the test added in `idb-save-store.test.ts` by idb-save-store-blocking-release-test.
Idea A: on a VersionError after a `blocking` close, show a "reload the page" notice via `say(...)`.
Idea B: reopen without a version (opens at the DB's current version), if the upgrade path allows it safely.
Prefer A first (small); update the pinning test to assert the notice.

Done: took idea A (reload notice on VersionError); idea B is unsafe because an older tab would read a newer schema. Test pins the notice.
