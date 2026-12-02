---
status: done
added: 2026-12-02
---

# e2e router reports the tested sha and a timestamp

## Problem

The `e2e ran on:` line named no commit and no time, so a pass or screenshot could not be tied to a commit and Mac fallbacks could not be dated.

## Proposed fix

The line now reads `e2e ran on: PC (job X, short lane, sha abc1234, 2026-12-01T19:30-07:00) -> exit N` (Mac fallbacks: worktree HEAD sha plus time; `sha unknown` when the job recorded none). A WARN line precedes it when the tested sha differs from the worktree HEAD and the trees differ. Prefix unchanged. Code: tools/ci/e2e-run-sha.ts (`localStamp`, `ranOnTail`, `headWarn`), tools/ci/e2e-route.ts.

## Test

tests/repo/e2e-run-sha-stamp.test.ts; the router tests pin the new line shape.
