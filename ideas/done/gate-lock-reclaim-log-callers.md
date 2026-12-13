---
status: done
added: 2026-12-10
---

# gate-lock-reclaim-log-callers (done)

Slice 2b-2a of rearch-lease-system. `dedupeFast` (tools/ci/gate-fast-dedupe.ts) now passes its `log` into the lock options, and `redmain:fix` (tools/ci/redmain-fix.ts) passes `{ log: (m) => d.out(m + '\n') }` to `acquireRedmain`, so lease-reclaim reasons reach the caller's log. Tests plant a lease held by a dead pid and assert the reason: tests/repo/gate-fast-dedupe.test.ts and tests/repo/redmain-fix.test.ts (both fail with the source change reverted).
