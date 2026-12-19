---
status: done
added: 2026-12-19
sim: no
size: S
priority: high
---

# Night 2026-12-19 not pushed: gate-fast-dedupe test read the real gate cache

The 02:00 push was refused: Mac gate:commit failed tests/repo/gate-fast-dedupe.test.ts:109 ("dedupeFast logs the lease reclaim of a dead in-flight holder"; got `gate:fast: cache hit tree 4996d2a ...`). Cause: `dedupeFast` consults the real gate cache for the repo's HEAD vs HEAD~1 before the lease, so a fresh stamp on the machine made the test return a hit. Fix: `dedupeFast` takes an optional `cwd` (default `process.cwd()`); the test runs in its temp repo and pre-records a real-cache stamp to prove independence.
