---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A save database that fails to open is said, not silent

## Goal

Find real faults when browser storage is unavailable or damaged.

## Files

- `src/game/platform/storage/create-save-store.ts`
- `src/game/app/save-open-fails-told.dom.test.ts`
- `docs/qa-regressions/2026-12-29-save-open-fault-silent.md`

## Outcome

One fault. When the database failed to open with an ordinary error (for example `UnknownError`) and localStorage worked, every
load and save failed and nothing was said at start-up. The game still retries the database, and now says once that progress may
not be saved; the notice is taken back when the database opens.
Test: `src/game/app/save-open-fails-told.dom.test.ts` (both tests fail on the old code).

Not proven: no browser run; no real browser was made to fail an open.
