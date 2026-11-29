---
status: done
added: 2026-11-29
sim: no
blocked-by: none
---

# pool:check --claim warns on file overlap

When two running claims list overlapping files (not only shared files), --claim prints a warning naming the other slug. Files: tools/ci/pool-check.ts, tests/repo/pool-check.test.ts. Test fails without the change.

Progress: done 2026-11-29. `--claim` prints a stderr warning naming other running claims with overlapping files (briefs/<slug>.json beside the lock keys; exit codes unchanged).
