---
status: done
added: 2026-12-22
priority: medium
class: bug
---

# e2e ran on: line names an earlier run's job

A second `pnpm e2e -- <specs>` in the same worktree printed an `e2e ran on:` line with the FIRST run's job id, sha and time (first job raw-20261223-055638-short-61af17; real second job 20261223-060121-short-f46b96, which the later `PC e2e ...` summary named correctly).

## Findings

The queue path printed `note.id`, the id the server's `submit-raw` returned. The server dedupes identical trees (jobKey) and answers a repeat submit with the earlier job's id, and the sha and time come from that reused run. So the line named the earlier job.

## Plan

Record this invocation's own id (`note.submitted`) and print it; when the server answered with another job, add `[server reused <id>: sha and time are that run's]`; with no submit id, print `unknown`.

## Outcome

Fixed in tools/ci/e2e-route.ts and tools/ci/e2e-route-remote.ts. Pinned by `tests/repo/e2e-route-ran-on-reused-job.test.ts` (fails on old main: the second run's line named the first run's job). No QA-REGRESSIONS row: that ledger is for owner-reported defects.
