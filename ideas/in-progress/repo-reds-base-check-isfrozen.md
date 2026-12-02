---
status: in-progress
added: 2026-12-02
---

# repo-reds-base-check-isfrozen

## Problem

Two repo tests fail on main 45edcde:
- tests/repo/base-check.test.ts "package.json has the base:check script" expects `tsx tools/ci/base-check.ts`; package.json has `sh tools/ci/base-check.sh` (bac0c3be4 added the wrapper). Test is stale.
- tests/repo/process-scenarios.test.ts isFrozen test expects an unreadable status file to mean not frozen; 2c4b58d28 made isFrozen fail closed (ENOENT stays false). Test is stale; production is right.

## Proposed fix

Update both tests to the current behaviour. No production change.

## Test

`corepack pnpm -s exec vitest run --project repo tests/repo/base-check.test.ts tests/repo/process-scenarios.test.ts`
