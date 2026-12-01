---
status: done
added: 2026-12-01
---

# Nightly precheck retry

## Findings

Measured 2026-12-01 in `~/Library/Logs/dev.tte.nightly-e2e-submit.log`: `nightly: precheck gate:commit at ef42853: FAIL`, then `not-run (precheck failed ...; not submitted)`. The reds (disk-guard and worktree-prune repo tests) were fixed on main at 00:36 (5ab5dc0), but nothing retried the precheck, so the night had no full e2e and 02:00 did not push. Same pattern on 11-29 at e580ded.

## Plan

When the precheck fails, retry at 00:15 and 01:15 (two launchd jobs, `nightly-e2e.ts submit-retry`) only if local main moved since the failed sha; cap 2 retries, stop at 02:00. Pure decision in `tools/ci/nightly-precheck-retry.ts`, test `tests/repo/nightly-precheck-retry.test.ts`. One log line per decision.
