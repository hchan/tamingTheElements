---
status: done
added: 2026-12-29
priority: high
size: small
sim: no
class: bug
---
# Stopping `nightly:collect` no longer cancels the browser run it was watching

## Goal

The full browser run of SIM 192 (32d3c24) was cancelled after 11 minutes and left no result.

## Outcome

Cause: the coordinator ran `timeout 60 pnpm nightly:collect` while the run was going. The collector follows the PC job with `--pc-attach`, and the
router cancelled the job on any signal, also when it had only attached to it. The run was then recorded as not-run.

Now a stopped follower leaves the job running and says so, and `nightly:collect` keeps the run pending so the next collect records it. A run that the
stopped process submitted itself is still cancelled, as is an explicit `--pc-cancel`. The direct (not queued) attach path is unchanged.

Test: `tests/repo/e2e-route-queue.test.ts` and `tests/repo/nightly-e2e-run-record.test.ts` (one new case each).
