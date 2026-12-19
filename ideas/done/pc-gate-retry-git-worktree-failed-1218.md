---
status: done
added: 2026-12-18
priority: medium
sim: no
size: S
---

# check:builder --pc-only retries once on "git worktree failed"

Evidence 2026-12-18 23:55 UTC: three `check:builder --pc-only` runs were submitted within about 6 minutes; the third exited 94 with `gate not run on the PC (git worktree failed); no Mac fallback`, while the PC probe showed it up (load 18, 15.8 GB free). A plain resubmit a minute later was accepted. A transient worktree-creation failure on the PC is reported like "PC down", so the builder or coordinator must notice and resubmit by hand.

Goal: on that specific reason, retry the PC submit once after a short bounded wait (wait-until.sh style, no bare sleep loop), then exit 94 as today. Print the PC-side git error line so the cause is visible.

Test: unit test of the retry decision with a stubbed submitter: first call "git worktree failed" then ok gives one retry and exit 0; two failures give exit 94; other reasons are not retried.

## Outcome

check:builder --pc-only retries once after a bounded pause when the PC reports "git worktree failed" (runPcRetryOnWorktreeFail in tools/ci/check-builder.ts, wrapped inside the rc 124 requeue and busy retry). Test: tests/repo/check-builder-worktree-retry.test.ts (fails without the retry).
