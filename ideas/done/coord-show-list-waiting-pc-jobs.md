---
status: done
added: 2026-12-17
priority: medium
---
# coord:show lists each waiting builder's PC job

Goal: coord:show prints, for each builder worktree with a pending PC gate or e2e, the job id and verdict (pending/pass/red), read from its .scratch log and the run ledger. Why: the coordinator greps worktree logs by hand every tick. Files: tools/ci/coord-show*.ts, test in tests/repo. Non-sim.

Outcome: done 2026-12-19; tools/ci/coord-pc-jobs.ts adds the `waiting pc jobs` block to `coord:show` (coord-pc-jobs.test.ts).
