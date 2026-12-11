---
status: done
priority: low
added: 2026-12-08
---

# IDB save store: test the blocking handler releases the connection

The `blocking` handler in idb-save-store.ts closes our connection when a newer tab upgrades; it has no test. Pin that a version-2 upgrade is not blocked and record what load() returns afterwards.
