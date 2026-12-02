---
status: done
added: 2026-12-02
---

# Test greenSkippedSmoke and resultFiles in e2e-failure-detail

## Problem

`greenSkippedSmoke` (tools/ci/e2e-failure-detail.ts) is the only thing that makes a green e2e exit (Playwright exits 0 on skips) print skipped @smoke tests, and `resultFiles` picks which report file is read. Neither had a direct test, so if `greenSkippedSmoke` silently returned '' a skipped smoke would read as plain green: a silent check.

## Proposed fix

Add tests/repo/e2e-failure-detail-skipped-smoke.test.ts covering greenSkippedSmoke (skipped smoke, real pass, real failure, empty and garbage text, non-smoke skip, tag-based smoke) and resultFiles (env override, fresh fetched results, stale ignored) with a temp dir under .scratch.

## Test

`corepack pnpm exec vitest run tests/repo/e2e-failure-detail-skipped-smoke.test.ts`; mutation: make greenSkippedSmoke return '' and see the skipped-smoke cases fail.
