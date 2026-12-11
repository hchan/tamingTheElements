---
status: idea
added: 2026-12-11
priority: medium
---

# e2e router re-attaches to an old job and tests a stale snapshot sha (exit 99)

Observed 2026-12-11 (measurement): `pnpm e2e -- tests/e2e/board-contest-card.spec.ts` run twice on merged main 613afd527. Both runs printed `e2e tested sha 80174aa but the worktree HEAD is 613afd5` and `exit 99`, with no Playwright JSON report. The second run reported the same queue job id as the first (raw-20261211-210957-short-16d71e), 2 minutes later, so it looks like the router re-attached to the earlier job instead of submitting a fresh one (hypothesis). 80174aa is the router's own `tte-remote snapshot` commit.

Wanted: a fresh submit per invocation (or a clear refusal), and the exit-99 line printing the snapshot's base sha so a mismatch can be read at a glance. Test: a router unit test that two submits for different HEADs never share a job id.

Acceptance: re-running the spec after a new merge tests the new HEAD.

Note 2026-12-11 (measurement): a third run of tests/e2e/board-contest-card.spec.ts on the PC (job raw-20261211-214801-short-b0ec8f) passed 3 of 3 in 18 s yet exited 99 "tested sha fe92d47 but HEAD is 2907c7d". fe92d47 is a `tte-remote snapshot` commit whose parent is HEAD; its tree differs only by the dirty `.claude/settings.local.json` (+17 lines, local settings that should never count). So exit 99 on a dirty main checkout is a false alarm, and part of the earlier mismatches may share this cause (hypothesis; the stale-job re-attach is still unproven).

Suggested: the router compares the snapshot's tree to HEAD's tree minus untracked/ignored local settings (or prints the snapshot diff stat) and does not exit 99 when only such files differ; or the snapshot excludes `.claude/settings.local.json`.
