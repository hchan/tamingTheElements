---
status: done
added: 2026-12-01
---

# Test lockRootOf and bgjobFile

## Problem

`lockRootOf` and `bgjobFile` in `tools/ci/e2e-bgjob.ts` have no direct test. They decide where the stop hook finds a waiting builder's registration file, so a wrong path silently makes the pool undercount builders.

## Proposed fix

Add `tests/repo/e2e-bgjob-paths.test.ts` covering the TTE_LOCK_ROOT override, the file name layout and the default and custom kind. No source change.

## Test

`corepack pnpm exec vitest run tests/repo/e2e-bgjob-paths.test.ts`; mutation: drop the `kind = 'e2e'` default and the test must fail.
