---
status: done
priority: high
added: 2026-12-23
---

# E2E trophy batch 5: move covered assertions to unit tests

## Problem

ambient-weather (149 s), ambient-overlays (89 s), headless-fixed-tick-shots (368 s) and hit-mark-element (135 s) still ran assertions that earlier batches had already moved into unit tests (ambient-weather-wiring.test.ts, fixed-tick-hit-bursts.test.ts, hit-streak-view-elements.test.ts, super-runner-elements.test.ts) but left the browser copies standing.

## Proposed fix

Slim each spec to the page-level journey and record the removed assertions in tests/e2e-removed-assertions.json.

## Test

No new unit test was needed: every removed assertion maps to an existing unit test (cited in the ledger entries; their mutation checks are in ideas/done/e2e-trophy-move-ambient-1223.md). tests/repo/e2e-assertion-ledger.test.ts, touched-specs.test.ts and headless-tick-pick.test.ts pin the ledgers.

## Outcome

- ambient-weather.spec.ts: 6 tests to 1 (mid-crossfade plus cast duck on a real page). Twins: ambient-weather-wiring.test.ts (stage mid-crossfade x4, cast duck, reduced motion), ambient-weather-view.test.ts.
- ambient-overlays.spec.ts: 6 tests to 1 (fire stage only). Twins: ambient-overlays.test.ts:11, ambient-overlays-view.test.ts:141,166,198, wiring test (every state, lightning gate, reduced).
- headless-fixed-tick-shots.spec.ts: the light-hit test removed and the hit-stop block cut from the fan test. Twins: fixed-tick-hit-bursts.test.ts:68,79,85.
- hit-mark-element.spec.ts: reduced-motion case and super-burst poll removed. Twins: hit-streak-view-elements.test.ts:51, super-runner-elements.test.ts:47.
- Estimated saving (proportional to the recorded durations, not measured): about 240 s per full run (ambient-weather measured 90 s, ambient-overlays 33 s on the PC).
