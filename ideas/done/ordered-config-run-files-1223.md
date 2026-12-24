---
status: done
priority: high
added: 2026-12-23
---

# Longest-first slots use only this run's files

## Problem

playwright.ordered.config.ts gives 11 of the 12 longest-first slots to specs not in the nightly set (about 1.5 min lost at the end) and drops the chromium-small project, so arcade, tester-mode and arcade-super run at the wrong viewport. Files: playwright.ordered.config.ts, tools/ci/e2e-order.ts, tools/ci/e2e-route-remote.ts, tests/repo/e2e-order.test.ts.

## Proposed fix

The router passes the run's file list in an env var (seen by worker processes too); splitHead picks only from it; restore chromium-small.

## Test

splitHead over the run's files; the ordered config keeps the small viewport for arcade and tester-mode specs. Acceptance: next full results.json shows several head projects and chromium-small.

## Outcome

Done. The router sets TTE_E2E_RUN_FILES (the named spec files) on an ordered full job; splitHead picks head slots only from it (unset: unchanged); the ordered config restores chromium-small (and head specs matching it keep 640x360). Test: tests/repo/e2e-order.test.ts.
