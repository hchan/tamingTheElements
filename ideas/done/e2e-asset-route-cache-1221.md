---
status: done
added: 2026-12-21
priority: high
---

# E2E worker-scoped asset route cache

Every e2e test pays about 6-7 s of fixed boot: Preload loads the whole manifest (about 211 files, 25.6 MB, plus stagebg.png 10.7 MB) into a fresh browser context with an empty HTTP cache, so the PC refetches about 38 MB per test from `vite preview`.
Goal: a worker-scoped in-memory cache (`tests/e2e/support/asset-cache.ts`, wired in `tests/e2e/support/test.ts`) that fulfills built asset URLs from memory after the first fetch. Opt out with `TTE_E2E_ASSET_CACHE=0`. Keep only if summed test time drops 10% or more on two PC runs of two specs.

## Outcome

Rejected and reverted (code commits aae03cbc5 and its fix were reverted; no test, so no test path applies). Two findings:

1. Only 4 of 219 specs import `tests/e2e/support/test.ts` (smoke, picker-bar, online-quick, online-p2-action-bar); the other 215 import `@playwright/test` directly, so a cache in the support fixture cannot help the suite. Of the 4, only picker-bar (7 tests, 13 cases) has 3 or more tests; smoke has 2, so the pair measured was picker-bar + smoke (15 cases). These are DOM-menu specs that barely touch Preload, so they are not the 6-7 s boot cases.
2. Measured on the PC (short lane, `TTE_E2E_VIA_QUEUE=0 pnpm e2e`, summed per-test times):
   - BEFORE: 9.5 s (15 passed). e2e ran on: PC (job 20261221-114735-short-2175ed, short lane, sha unknown (no status.json was fetched from the job), 2026-12-21T03:48-08:00) -> exit 99
   - AFTER 1 (first version): 4 flaky tests (`route.fetch: Test ended`, `apiResponse.body: Response has been disposed`), smoke WebGL took 12.6 s on its first attempt. e2e ran on: PC (job 20261221-114922-short-0778fc, ..., 2026-12-21T03:50-08:00) -> exit 99
   - AFTER 2 (errors swallowed): 14.1 s, 15 passed, +48% slower. e2e ran on: PC (job 20261221-115038-short-0a560e, ..., 2026-12-21T03:52-08:00) -> exit 99
   Exit 99 on all three runs: tests ran and passed, but the router could not fetch status.json to confirm the sha (it printed "ran unknown").

If revisited: the route layer must live in a shared base used by all 215 `@playwright/test` specs (a config-level fixture file, which is a risk row for `playwright.config.ts`), and be measured on specs that really boot the game (arcade/arena specs). Route interception also adds a Node round trip per asset, which for small DOM-only specs costs more than it saves.
