---
status: idea
added: 2026-12-21
priority: high
---

# E2E worker-scoped asset route cache

Every e2e test pays about 6-7 s of fixed boot: Preload loads the whole manifest (about 211 files, 25.6 MB, plus stagebg.png 10.7 MB) into a fresh browser context with an empty HTTP cache, so the PC refetches about 38 MB per test from `vite preview`.
Goal: a worker-scoped in-memory cache (`tests/e2e/support/asset-cache.ts`, wired in `tests/e2e/support/test.ts`) that fulfills built asset URLs from memory after the first fetch. Opt out with `TTE_E2E_ASSET_CACHE=0`. Keep only if summed test time drops 10% or more on two PC runs of two specs.

## Outcome

Open.
