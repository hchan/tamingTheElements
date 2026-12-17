---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin RELAY-PACKAGE.md constants to src/core/relay/constants.ts

docs/RELAY-PACKAGE.md states MAX_BATCH_FRAME 305, REORDER_LEAD_MAX 512, MAX_QUEUE 2000, RESTING_CLOSE_MS 60 s and DEFAULT_BATCH_EVERY 1.
All match the constants today; `tests/repo/relay-package-doc-consts.test.ts` pins each doc sentence to the imported constant.
