---
status: brainstorm
added: 2026-12-08
sim: no
size: S
priority: medium
---

# nightly:diagnose: mark precheck blockers as record of the run, add a recheck hint

## Problem

`nightly-fix-status.json` carries `precheck: claude-check failed: ...` (written by tools/ci/nightly-collect-precheck.ts `recordPrecheckBlockers`, via `writeFixStatus`, at the 02:00 run). tools/ci/nightly-diagnose.ts only reads status files (`diagnose()`), and a manual `nightly:claude-check` later in the day writes nothing, so it can never supersede the blocker. That is by design (the status is the record of that run) but the brief reads as a live failure and misled today's triage.

## Proposed fix

In `diagnose()` lines, print precheck blockers as `blocker (recorded at <finishedAt>, recheck: pnpm nightly:claude-check): ...`; no change to needsFix. Test in tests/repo/nightly-diagnose.test.ts. The real fix for the failure itself is making the 02:00 env stable (the azure credential env), which is owner-side.
