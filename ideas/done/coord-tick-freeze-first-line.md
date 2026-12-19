---
status: done
added: 2026-12-17
priority: medium
---
# coord:tick first line names the PC-gate freeze and the failing test

Goal: when pc:gate status is FREEZE (red on main), coord:tick prints one first line with the failing test name, the job id, whether the red job ran on the current main sha, and that only --fix rows merge. Why: on 2026-12-17 the queue stalled about 15 minutes before anyone saw the freeze, and a stale-sha red looked live. Test: tests/repo case with a stub gate status. Files: tools/ci/coord-tick.ts (blocked by the ac272 branch, which also edits it).

Closed 2026-12-19: shipped in 2ea07c2ad
