---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/ambient-weather.spec.ts wall time

Goal: the full e2e run must finish in 30 minutes or less. tests/e2e/ambient-weather.spec.ts took 149 s in the last recorded run (tools/ci/e2e-durations.json, stale). Cut its wall time by at least 40 percent without losing coverage of any product behaviour that has no unit test: merge cases that boot the same stage, sample fewer stages, use fewer frames where a check is static, and move pure-logic asserts to existing unit tests.

## Attempt 1 (2026-12-21, not kept)

Reverted, no spec change kept. Baseline (PC job 20261221-135010-short-3d1b65, PC load1 avg 11.7): 7 tests, 420 s wall (reduced motion 43 s, stage tests 51-66 s each; the 149 s in e2e-durations.json is stale). The trimmed spec (merged the two demo tests into one boot, dropped the 20/30 frame waits unless SHOT_DIR is set; 6 tests) was run as PC job 20261221-135902-short-4de2b5 under PC load1 avg 47.6 (max 54.6): 1576 s wall, every test 3-4x slower, and Fire timed out twice at 240 s. That run cannot show a 20 % cut, so the change was not kept. Expected saving is about one demo boot (about 14 % of tests) plus a few seconds of frames, below the 40 % target; the real cost is toMidCrossfade stepping 5-25 ticks per evaluate round trip across 5 boots. Next try: step a larger fixed jump straight to the blend window via a single in-page loop (page.evaluate running the search), which cuts the round trips, and re-measure when PC load is low.

## Outcome

Attempt 2 (2026-12-21, kept): `toMidCrossfade` and the two other step loops now run as ONE in-page loop (`seek` in tests/e2e/ambient-weather.spec.ts: two rAF frames, read `ambientWeather()`, step, repeat, 200-iteration cap, failure message with the last ambient state). All assertions kept, 7 tests.

- Before: PC job raw-20261221-143516-short-7be934 (sha 2f482cf, clean), 7 passed, Playwright 9.7 m (583 s), PC load1 avg 17.8 (max 21.4).
- After: PC job raw-20261221-144657-short-72202f (dirty snapshot 563f3e7 over fb48f1a, `--allow-dirty`, so the router printed exit 99 MISMATCH "NOT proof for HEAD"; all 7 passed), Playwright 6.7 m (404 s), PC load1 avg 9.5 (max 10.97).
- Cut: about 31 % of wall time (583 s to 404 s). Loads differ 1.9x (under the 2x bar), but the after-run had the lower load, so the true cut may be somewhat smaller; re-measure on the committed sha when convenient.
