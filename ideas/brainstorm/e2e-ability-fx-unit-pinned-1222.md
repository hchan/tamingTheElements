---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Drop ability-fx e2e tests whose assertions unit tests already pin

Owner priority: faster full e2e. Remove tests in tests/e2e/ability-fx.spec.ts whose every assertion is covered by unit tests
(src/game/fx/ability-aura*.test.ts etc.); keep any test with an uncovered assertion. Acceptance: summed test time drops 30% or more.

## Progress

Baseline job raw-20261223-004517-short-159d08: 14 tests, sum 121.0 s, load1 avg 6.7. After run 1 (raw-20261223-004911-short-ac8cc9): 9 tests, sum 155.7 s but load1 avg 20.4 max 31 (supers 23-33 s vs 8-14 s): load-distorted, rerun.

After run 2 attempt 1 (raw-20261223-010117-short-b6d066) sat in the PC queue 570 s with a stalled log and was cancelled by me (exit 130); retried.
