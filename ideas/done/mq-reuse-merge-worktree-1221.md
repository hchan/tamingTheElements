---
status: done
added: 2026-12-21
priority: high
size: S
sim: no
class: process
---

# Merge queue: reuse one merge worktree across rows

Each merge:queue row does a fresh checkout of about 16,000 files (about 5 min per row); tonight the oldest of 60 rows waited 1016 min. Keep one persistent merge worktree and reset it to main per row (git reset --hard plus clean, never in the main checkout). Test: a fixture queue of two rows reuses the same worktree path and the second row sees no files left over from the first. Acceptance: per-row wall time measured before and after in the runner log.

## Measurement (2026-12-21, builder; not built)

- The only per-row checkout is `runOnParent` in tools/ci/merge-queue.ts (`git worktree add --detach .scratch/merge-queue-parent <sha>`). It runs only when a step went red after the merge (baseline re-run on the pre-merge parent, and the repo-tests guard), not on every row.
- ~/claudetmp/mq-runner.log (121,290 lines): 6,727 merge:queue invocations, 542 "Preparing worktree" lines, i.e. about 8% of rows check out at all. Checkout is 16,135 files.
- Timed here, idle machine: `git worktree add --detach` of HEAD = 3.8 s wall, `worktree remove --force` = 2.0 s (16,140 tracked files). Not the claimed 5 min per row; under heavy load it may be several times slower, but it cannot explain 1016 min of waiting for the oldest of 60 rows.
- Conclusion: the checkout is not the dominant per-row cost, so no persistent-worktree change was built. The log has no per-row timestamps, so the real per-row time is unknown; next step is to add start/end timestamps per row to mq-runner.ts (rc=21-hint branch also edits it, so sequence after that) and find the real cost (the `tsc -b` cheap check, `pnpm install`/test steps, lock waits, or runner idle between rows).

## Outcome

Closed without a build (2026-12-22): the measurement above (commit 4ec6f9034) shows the merge-worktree checkout runs on about 8% of rows and takes about 4 s idle, so it is not the dominant per-row cost. Per-row timings are tracked by mq-runner-row-timings-1221.
