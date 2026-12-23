---
status: done
priority: low
added: 2026-12-23
---

# gate:builder-lite passed a branch that added ARCADE_AI_STRIKE_MINION_ON = false, then mq reverted it (rc 21) on tests/repo/dark-flags-ledger.test.ts

## Problem

gate:builder-lite passed a branch that added ARCADE_AI_STRIKE_MINION_ON = false, then mq reverted it (rc 21) on tests/repo/dark-flags-ledger.test.ts

## Proposed fix

builder-lite's repo-guards step now adds tests/repo/dark-flags-ledger.test.ts (scans src/core) via scanGuards() in tools/ci/builder-lite.ts when the diff touches src/core/; other diffs are unchanged.

## Test

tests/repo/builder-lite.test.ts 'scan guards' (fails on old main).


## Outcome

Done: tests/repo/builder-lite.test.ts (gate:builder-lite scan guards) covers it.
