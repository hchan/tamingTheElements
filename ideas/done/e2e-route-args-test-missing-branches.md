---
status: done
added: 2026-11-30
size: S
---

# e2e-route-args test: missing branches

Goal: cover untested branches of the e2e router argument parser.
Files: tests/repo/e2e-route-args.test.ts (existing); tools/ci/e2e-route-args.ts (read; edit only if a case exposes a bug).
Add cases: `--pc-lane short|full` (and an invalid value), `--workers 0` and a non-integer rejected, repeated `--pc-include` accumulates, and `--pc-fetch`, `--pc-attach`, `--pc-cancel` parse as expected.
Test: the added `it` blocks; each fails if its branch is removed from the parser.
Acceptance: `pnpm exec vitest run tests/repo/e2e-route-args.test.ts` green and all listed flags covered.
