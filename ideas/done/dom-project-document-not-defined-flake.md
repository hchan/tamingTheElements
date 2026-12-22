---
status: done
priority: medium
added: 2026-11-30
sim: no
size: S
---
# dom project: "ReferenceError: document is not defined" unhandled error on the PC gate

PC job raw-20261130-075543-unit-ab8676 (gate:fast for super-burst-view-test, a test-only change) failed `test:dom` with all 122 files and 876 tests passed but `Errors 1 error`: an Unhandled Error `ReferenceError: document is not defined`, preceded by `DOMException [NotSupportedError]: Failed to load external stylesheet "http://localhost:3000/assets/css/menu-showcase.css". CSS file loading is disabled.` The same project run locally on the Mac passed with no error, so it looks like a late async stylesheet load firing after happy-dom teardown on the PC.

Find the dom test that loads menu-showcase.css (a `<link>` in a fixture) and make it await or strip the link, so no stylesheet load outlives the environment. Check by running `vitest run --project dom` on the PC several times.

## Second PC red, same change (raw-20261130-083356-unit-5e6424)

`tests/repo/e2e-server.test.ts` "E: a port that stays taken is reported (holder named), backed off, then given up on" failed with `expected ... to match /same failure again/` on the loaded PC (the supervisor log shows a preview killed after 3 timeouts, so the expected line never appeared in time). It passed locally in `vitest run tests/repo` (333 files). Likely a timing flake under load: widen the wait or fake the clock. Both PC reds were outside the diff (one new test file plus an idea file).

## Pool-check note (2026-11-30, ideas-hygiene-1130b)

Part 1 (menu-showcase stylesheet load) merged in e735b80a9. Part 2 (e2e-server.test.ts "a port that stays taken" timing flake under PC load) is still open, so the idea stays. pool:check "merged but not moved" is a false positive.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice (30d66cfe9, test tests/repo/e2e-server.test.ts, see Done below): part 2: the e2e-server.test.ts "a port that stays taken" timing flake under PC load.

## Done (2026-11-30, dom-project-document-not-defined-flake)

Part 2 root cause: the test's port holder was a bare net server that accepts and never answers, so the supervisor's health probe timed out against it; when the first preview start was slow (loaded PC) it SIGKILLed the starting preview, a different failure key, so four identical "port in use" exits (needed for "same failure again") never happened. Fix: the holder answers 200 (http server), plus a slow-first fake-vite mode and a test that reproduces the slow start (fails with the old mute holder). Part 1 merged earlier (e735b80a9).
