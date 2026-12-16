---
status: idea
added: 2026-12-16
priority: medium
---

# Verify stage-hazards e2e after the announcer change

Commit 766c8c48a moved the assertion in tests/e2e/stage-hazards.spec.ts to the announcer's `#liveRegion` without a run. The announcer spaces polite lines 1.5 s apart, so run it 5x on the PC and fix the assertion if flaky.

## Status 2026-12-16: owed

The PC short lane stayed queued for over 20 minutes (job raw-20261216-095851-short-a30a62, holders online-result-destroy-pageerror-step2 and nightly-wt), so the job was cancelled and the spec was NOT run. Still owed: `corepack pnpm e2e -- tests/e2e/stage-hazards.spec.ts --repeat-each 5`; if flaky, replace the `toHaveText` on `#liveRegion` with `expect.poll` (no waitForTimeout).
