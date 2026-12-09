---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# nightlyBlocksDay boundary tests

`nightlyBlocksDay` (tools/ci/pc-gate-logic.ts) was only reached through `decide`. Pin its null start, 07:00 edge, 07:00 + grace edge and `localOffsetMin` shift directly in tests/repo/pc-gate-logic.test.ts.
