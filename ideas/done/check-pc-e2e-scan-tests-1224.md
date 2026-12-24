---
status: done
priority: medium
added: 2026-12-24
---

# check:pc runs the e2e rules when a browser spec changed

## Problem
The World Tour branch passed check:pc and then put main red: `tests/e2e/tour-map-regions.spec.ts` had an `expect.poll` without a message, which `tests/repo/e2e-raw-waits.test.ts` forbids. That test reads the specs from disk, so `vitest related` never picks it.

## Outcome
`tools/ci/check-pc-scan-tests.ts` adds every `tests/repo/e2e-*.test.ts` when a file under `tests/e2e` changed (about 35 s on a busy Mac). Test: `tests/repo/check-pc-scan-tests.test.ts`.
