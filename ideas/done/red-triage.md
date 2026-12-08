---
status: done
added: 2026-12-02
---

# A red PC gate needs an automatic triage and fix brief

## Problem

When the hourly PC gate goes red, `redmain-fix.ts` called a red that did not reproduce on the Mac "flaky" and proposed a known-red entry. On 2026-12-01 the reds were Linux-only (env-only) failures that this would have dismissed.

## Proposed fix

Pure `tools/ci/red-triage.ts`: classify a red as known, env-only (PC fail, Mac pass at the same sha), flaky, regression (fails on both; suspects ranked by touched files overlapping the failing files) or infra. `redmain-fix.ts` uses it: env-only and regression write `ideas/brainstorm/red-<class>-<sha7>.md` with the brief (failing file:line, suspects, suggested `merge:queue --fix`). Proposal only: never auto-merges, never auto-reverts. `red-notices.ts` gets one line per triage result.

## Test

`tests/repo/red-triage.test.ts` (PC fail + Mac pass is env-only; known red is known with no idea; both fail with one suspect touching the failing file is regression with that suspect first) and `tests/repo/redmain-fix.test.ts` (tick writes the env-only idea file in a temp dir).
