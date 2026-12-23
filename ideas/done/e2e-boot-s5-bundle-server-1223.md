---
status: done
priority: low
added: 2026-12-23
---

# e2e boot S5: serve a bundled test build to e2e (fewer script requests)

## Problem

S5 of e2e-30min-cheaper-boot-1221 assumed the e2e webServer serves an unbundled build (41 script requests).

## Finding

Moot. `playwright.config.ts` webServer runs `tools/ci/e2e-server.ts <port>`, which already runs `vite build --mode test` (keeps `window.__TTE__`, `?ff=`, `?manual=1`, `?seed=`) and then `vite preview` under supervision (with the hold front); `reuseExistingServer` is opt-in. The 41 scripts counted in S1 are the rollup chunks of that bundled build (vite.config.ts splits sim, data, defence-view, sheet-view and others on purpose), not unbundled modules. Fewer, larger chunks would be a vite.config.ts chunking change (budget and lazy-load trade-offs), not a server change; no measurable gain is claimed, so no config change was made.

## Test

No change, so no new test (the existing tools/ci/e2e-server tests already pin the build mode).

## Outcome

No code change: S5 is moot (server already a test-mode bundle). No new test; tests/repo/ideas-queue.test.ts covers the idea file.
