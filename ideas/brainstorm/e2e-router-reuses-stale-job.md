---
status: idea
added: 2026-12-11
priority: medium
---

# e2e router re-attaches to an old job and tests a stale snapshot sha (exit 99)

Observed 2026-12-11 (measurement): `pnpm e2e -- tests/e2e/board-contest-card.spec.ts` run twice on merged main 613afd527. Both runs printed `e2e tested sha 80174aa but the worktree HEAD is 613afd5` and `exit 99`, with no Playwright JSON report. The second run reported the same queue job id as the first (raw-20261211-210957-short-16d71e), 2 minutes later, so it looks like the router re-attached to the earlier job instead of submitting a fresh one (hypothesis). 80174aa is the router's own `tte-remote snapshot` commit.

Wanted: a fresh submit per invocation (or a clear refusal), and the exit-99 line printing the snapshot's base sha so a mismatch can be read at a glance. Test: a router unit test that two submits for different HEADs never share a job id.

Acceptance: re-running the spec after a new merge tests the new HEAD.
