---
status: done
added: 2026-12-16
sim: no
priority: low
---
# pool-check-next log split

Moved the pool-log JSONL helpers (PoolLogEntry, appendPoolLog, readPoolLog, poolReport, parseLogArgs) from tools/ci/pool-check-next.ts into tools/ci/pool-log-store.ts, re-exported from pool-check-next.ts; fixed its "pure, no git" header. pool-check-next.ts is now under 420 lines (test in tests/repo/pool-next.test.ts).
