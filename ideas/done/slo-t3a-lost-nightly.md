---
status: done
added: 2026-12-01
---

# SLO T3a: a lost nightly PC job must not block the watcher for 14 h

`tools/ci/nightly-watch.ts` blocked on `gpu:wait` for up to 14 h on a job that only looked running. Each `gpu:wait` is now capped at
`MAX_RUN_H` (3, exported for the later SLO module). A job still pending after the cap (timeout, recorded as exit 124) or reported lost
(exit 93) is collected once via `collect-and-fix`, which records not-run. Lock and idempotency unchanged; exit 94 retries still bounded by `WATCH_MAX_MS`.
