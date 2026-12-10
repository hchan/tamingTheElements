---
status: done
priority: low
added: 2026-12-08
---

# IDB save store: reopen after a failed open

`createIdbSaveStore` caches `dbPromise ??= openDB(...)`, so a rejected open (for example a VersionError) stays cached for the whole session and every later load or save fails even after the cause is gone. Clear the cached promise when the open rejects so the next call retries, the same pattern as the replay store fix (0f3741830).
