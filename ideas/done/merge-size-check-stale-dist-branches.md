---
status: done
added: 2026-11-27
---

# Merge: size:check stale dist warning (3 branches, one change)

All add a warning in tools/ci/size-check.ts when dist/ is older than src/, with a test. No src/core, goldens or shared files.

- wt-idea-ship1 (aa7ec6aa): queued, 23-line change plus test. Canonical.
- wt-idea-ship11 (2537607e): same idea, unqueued. Duplicate: yes.
- wt-idea-ship16 (31b88094): same idea, unqueued. Duplicate: yes.

Next step: merge ship1 via merge:queue. Drop ship11 and ship16 (duplicate).

## What shipped

`staleDistWarning` and `newestMtime` are on main in tools/ci/size-check.ts (warns when dist/index.html is older than src/), with tests in tests/repo/size-check.test.ts. Nothing left to merge; the ship1/ship11/ship16 branches can be dropped.
