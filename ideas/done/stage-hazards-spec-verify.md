---
status: done
added: 2026-12-16
priority: medium
---

# Verify stage-hazards e2e after the announcer change

Commit 766c8c48a moved the assertion in tests/e2e/stage-hazards.spec.ts to the announcer's `#liveRegion` without a run. The announcer spaces polite lines 1.5 s apart, so run it 5x on the PC and fix the assertion if flaky.

## Status 2026-12-16: owed

The PC short lane stayed queued for over 20 minutes (job raw-20261216-095851-short-a30a62, holders online-result-destroy-pageerror-step2 and nightly-wt), so the job was cancelled and the spec was NOT run. Still owed: `corepack pnpm e2e -- tests/e2e/stage-hazards.spec.ts --repeat-each 5`; if flaky, replace the `toHaveText` on `#liveRegion` with `expect.poll` (no waitForTimeout).

## Status 2026-12-16 (second attempt): still owed

Job raw-20261216-121125-short-ba790a (sha ec79493) sat in cpu-short for over 21 minutes (router queue 7-8 queued; holders e2e-red-status-ring-tide-timeout-2-419a7416, then owed-e2e-runs-1216-f8e8d535). Cancelled with `--pc-cancel`; the spec was NOT run and no fix was made. Still owed: `corepack pnpm e2e -- tests/e2e/stage-hazards.spec.ts --repeat-each 5`, then 3 consecutive green repeat runs; if flaky, replace the `toHaveText` on `#liveRegion` with `expect.poll`.

## Result 2026-12-16 (third attempt): green

`corepack pnpm e2e -- tests/e2e/stage-hazards.spec.ts --repeat-each=5` on the PC: 20 passed, 0 failed, 0 flaky (37.5 min, each of the 4 element stages x5). No assertion change needed.
e2e ran on: PC (queue job raw-20261216-143927-short-c1d754, short lane, sha c8b1998 = snapshot of HEAD 885f753) -> exit 0
