---
status: done
added: 2026-12-21
priority: medium
Sim: no
---

# gate:fast dedupe reclaim test flaked on a cache hit

tests/repo/gate-fast-dedupe.test.ts "dedupeFast logs the lease reclaim of a dead in-flight holder" failed in the 2026-12-21 nightly PC gate:commit: a cache hit returned before the dead-holder path.

## Outcome

The test now strips inherited GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE/GIT_COMMON_DIR, seeds a green stamp for the exact key, then purges the temp repo's stamp store (asserted to lie inside the temp repo) so a hit cannot short-circuit the lease path. Pinned by tests/repo/gate-fast-dedupe.test.ts; the seeded variant failed on the old body.
