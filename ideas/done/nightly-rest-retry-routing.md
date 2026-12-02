---
status: done
added: 2026-12-01
sim: no
size: S
---

# nightly-e2e submit-retry --tier rest is not routed to tte-gate/rest/

`nightly-e2e submit-retry --tier rest` calls `submitRetry(d, tier)` with the main deps (tools/ci/nightly-e2e.ts), unlike `submit`, which wraps `restDeps` (tools/ci/nightly-rest.ts). A rest retry would overwrite the main nightly-status.json and start the push watcher. Fix: a retry whose tier (explicit, or inherited via `tierOf(prev)`) is rest uses the rest status dir and starts no watcher. Test in tests/repo/nightly-rest-collect.test.ts.
