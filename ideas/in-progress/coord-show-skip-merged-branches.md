---
status: in-progress
added: 2026-12-17
priority: low
size: S
---

# coord:show: skip merged branches in queue-ready

`== queue-ready ==` (tools/ci/coord-queue-ready.ts) listed branches whose only commits beyond main are `Merge branch 'main'` syncs, all `gate:unknown`, burying real unmerged work. Branches with no non-merge commit beyond main are now collapsed into one `N already in main` line, and a main-sync tip is shown by its last non-merge subject. Test: tests/repo/coord-queue-ready.test.ts.
