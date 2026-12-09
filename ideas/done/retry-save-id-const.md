---
status: done
sim: no
size: S
added: 2026-12-08
---

# Export RETRY_SAVE_ID from flow.ts

flow.ts sets `retry.id = 'retrySave'` and flow-results.dom.test.ts selects `#retrySave`. Export `RETRY_SAVE_ID` and use it in both. Id value unchanged; layer game/app only.
