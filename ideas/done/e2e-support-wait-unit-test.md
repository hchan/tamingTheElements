---
status: done
added: 2026-12-15
priority: low
---

# Unit test for e2e wait helpers

Only `arenaTimeoutDetail` in `tests/e2e/support/wait.ts` had a test. `tests/repo/e2e-support-wait.test.ts` now pins `waitFor`, `appSnapshot`,
`frames` and `framesN` with a fake Page (type-only Playwright import, fake timers for the hang guard).
