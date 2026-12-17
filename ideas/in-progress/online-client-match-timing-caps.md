---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Online client doc: match timing caps and constants pinned

docs/ONLINE-CLIENT.md said the arena starts with the announced timing, but `checkMatch` (src/game/app/online-quick-model.ts) caps the input delay at
`ONLINE_MAX_START_INPUT_DELAY` (3) and batch at `ONLINE_MAX_BATCH_EVERY` (2). Also fixed a broken sentence in the header. Extend
tests/repo/online-client-doc-consts.test.ts to pin the caps and the timing constants the doc states (PING_MS, BACKOFF_MS, BACKOFF_MAX_MS,
MATCH_GRACE_MS, IDLE_GRACE_MS, RTT_WINDOW). HELLO_TIMEOUT_MS is not stated in the doc, so it is not pinned.

Docs and tests only.
