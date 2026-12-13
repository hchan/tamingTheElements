---
status: done
added: 2026-12-13
priority: medium
---

# nightly-watch-exit-handling

tools/ci/nightly-watch.ts: only gpu:wait exits 0, 93 and 124 count as ended (other codes are retried once, then returned without collecting); the 14 h unreachable give-up now returns 94 instead of 0, status left pending, lock released.
