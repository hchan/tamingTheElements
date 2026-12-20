---
status: done
priority: medium
added: 2026-11-30
---

# Full e2e: ten screenshot/evaluate specs hit the 60 s test timeout (3.6 h run)

Cause class: infra/perf timeout (SwiftShader screenshots), not a logic red. Job raw-20261130-121709-full-1ba9e4, HEAD eaf7055b8b, 728 tests: 712 passed, 15 failed, 1 skipped, 3.6 h (12823 s).

Evidence: `Test timeout of 60000ms exceeded.` (1.1 to 1.2 m each) on arcade-floor-contrast-shots.spec.ts:17, arcade-tag.spec.ts:342 (`locator.screenshot`), callout-pop-lanes.spec.ts:187, cc-fx-shot.spec.ts:81 (`page.evaluate`), cc-fx.spec.ts:103 (`page ... has been closed`), hazard-foe-overlap.spec.ts:19, headless-fixed-tick-shots.spec.ts:30 (water, air, earth), stage-hazards.spec.ts:55. Slow files in the same run: status-ring 7.4 m, ambient-weather 7.1 m, roster24-shot 6.6 m.

Next: rerun just these specs alone through the router; if they pass alone, raise their per-spec timeout from measured durations (`tools/ci/e2e-durations.json`) or fix the shared screenshot helper to wait for a settled frame; record any still red in `known-red.json`.

## Findings (2026-11-30, builder e2e-full-60s-timeouts-swiftshader-shots)

- Common cause: the 60 s default (`playwright.config.ts` `timeout`) is a tail-variance limit for these shot specs. Same-file siblings passed at 17-56 s in the same run (arcade-floor-contrast fire/water/air 24-30 s, cc-fx-shot `downed-rise-mid` 47.6 s, cc-fx stun 56 s), and callout-pop-lanes siblings already carry `test.setTimeout(180_000)` (2.6 m passes). The ten reds were the unprotected tests that crossed 60 s under full-suite load (reported 1.1-1.2 m).
- Fix: `test.setTimeout(180_000)` on those ten tests (8 spec files, no config change, same pattern as callout-pop-lanes). `gate:commit` green (349 s, TTE_CPU_LOAD_WAIT=1).
- NOT verified in a browser: the PC was down (pc:probe "PC down (timeout)", router exit 94, `e2e ran on: nowhere`). Kept as an idea: rerun arcade-floor-contrast-shots, stage-hazards, cc-fx-shot, cc-fx via the router when the PC is up, then `idea:move` to done.
- Not touched: status-ring 7.4 m, ambient-weather 7.1 m, roster24-shot 6.6 m (slow but within their budgets).

- DONE slice (verified in Verification below; d15422d97 and d3722de2b on main, test.setTimeout(180_000) in tests/e2e/stage-hazards.spec.ts): rerun arcade-floor-contrast-shots, stage-hazards, cc-fx-shot and cc-fx through the router once the PC is up (not verified in a browser), then idea:move to done.

## Verification (2026-11-30, long gate, no @smoke)

- Fix already on main (test.setTimeout(180_000) in the 8 spec files). Reran arcade-floor-contrast-shots, stage-hazards, cc-fx-shot, cc-fx via the router: "e2e ran on: PC (job 20261201-024347-short-c5bd09, short lane) -> exit 0", ran sha 374d747 (router line), 26 passed, 0 failed, 10m23s.
- Durations: stage-hazards fire/water/earth 1.1 m / 1.3 m / 1.1 m (over the old 60 s, pass under 180 s), air 30.3 s; arcade-floor-contrast fire 20.9 s, air 30.1 s; cc-fx-shot rise tilt 20.4 s; cc-fx Classic Tornado 34.4 s.
