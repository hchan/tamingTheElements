---
status: idea
added: 2026-11-30
---

# Full e2e: ten screenshot/evaluate specs hit the 60 s test timeout (3.6 h run)

Cause class: infra/perf timeout (SwiftShader screenshots), not a logic red. Job raw-20261130-121709-full-1ba9e4, HEAD eaf7055b8b, 728 tests: 712 passed, 15 failed, 1 skipped, 3.6 h (12823 s).

Evidence: `Test timeout of 60000ms exceeded.` (1.1 to 1.2 m each) on arcade-floor-contrast-shots.spec.ts:17, arcade-tag.spec.ts:342 (`locator.screenshot`), callout-pop-lanes.spec.ts:187, cc-fx-shot.spec.ts:81 (`page.evaluate`), cc-fx.spec.ts:103 (`page ... has been closed`), hazard-foe-overlap.spec.ts:19, headless-fixed-tick-shots.spec.ts:30 (water, air, earth), stage-hazards.spec.ts:55. Slow files in the same run: status-ring 7.4 m, ambient-weather 7.1 m, roster24-shot 6.6 m.

Next: rerun just these specs alone through the router; if they pass alone, raise their per-spec timeout from measured durations (`tools/ci/e2e-durations.json`) or fix the shared screenshot helper to wait for a settled frame; record any still red in `known-red.json`.
