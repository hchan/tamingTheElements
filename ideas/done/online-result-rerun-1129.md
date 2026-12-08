---
status: done
added: 2026-11-29
---

# Rerun online-result.spec.ts on the PC and fix or record

Goal: the nightly of 2026-11-28 (3131139) failed 8 tests of tests/e2e/online-result.spec.ts in `pickAndReady` (online-result.spec.ts:157, called from `startMatch` at :140), classed P0 `real`, `unfixed` (the fix step died on `claude failed (exit 1)`). The c4cabb0 night of 2026-11-29 did not list them (its 9 reds were responsive.spec.ts x8 and weather-d5-help.spec.ts), so they may already be fixed or flaky. Rerun `corepack pnpm e2e -- tests/e2e/online-result.spec.ts` through the router (PC only, no Mac fallback, copy the `e2e ran on:` line), then: green 3 times in a row = close the idea and note it in the existing brief online-result-pickandready-red.md; red = fix the helper or app, rerun the same spec plus `gate:commit` on merged main (cap 3 rounds); a repeat flake = record in tools/ci/known-red.json.
Files: tests/e2e/online-result.spec.ts, tests/e2e/support (read first), tools/ci/known-red.json only if recorded (shared).
Tests: the spec itself, 3 repeats on the PC.
Acceptance: 3 green repeats on merged main or a recorded known-red entry with an idea link. Sim: no.

## Result (2026-11-29, main f98c16332)

`corepack pnpm e2e -- tests/e2e/online-result.spec.ts --repeat-each 3`: 24 passed, 0 failed (8 tests x 3), PC short lane, job 20261130-050820-short-4f3fb4, 16m30s (queue 2447s).
`e2e ran on: PC (job 20261130-050820-short-4f3fb4, short lane) -> exit 0`
Green 3/3, so the 2026-11-28 reds in `pickAndReady` did not reproduce; no known-red edit, no code change. Closed.
