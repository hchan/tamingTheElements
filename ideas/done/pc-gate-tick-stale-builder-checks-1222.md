---
status: done
added: 2026-12-22
size: S
priority: low
sim: no
class: process
---

# pc:gate tick prints a 3-day-old builder check as RUNNING

`pc:gate tick` and `pc:gate status` print `pc-gate: worktree <name>: check RUNNING job raw-20261219-... for <sha>` for a builder worktree whose
`.scratch/cb.log` has a `gate: submitted` line that was never collected (printed by `worktreeCheckLine` in tools/ci/pc-gate-worktree-checks.ts).

Fix: a pure `isStaleCheck(job, now, mtime)` (job id timestamp, else file mtime); older than 24 h prints once as `STALE (>24h, not collected)`.
Read-only; other worktrees' files are never touched. Test: tests/repo/pc-gate-stale-builder-check.test.ts.

## Outcome

Done: `isStaleCheck` and the STALE label in tools/ci/pc-gate-worktree-checks.ts; test tests/repo/pc-gate-stale-builder-check.test.ts.
