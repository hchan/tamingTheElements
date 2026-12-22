---
status: done
added: 2026-12-21
priority: high
---

# Demote low-value important-tier e2e specs to P2 (nightly under 30 min)

Goal: cut the important set's summed test-seconds by at least 20 percent by moving specs whose nightly value is low (covered by unit/dom tests,
screenshot-only, or near-duplicates of another P1 spec) to P2 in `tools/ci/test-tiers.json`. Never demote specs cited in QA-REGRESSIONS,
PARITY or known-red, smoke, online/lobby/netcode, or specs a P0 rule names.

## Outcome

Four specs moved from P1 to P2 in `tools/ci/test-tiers.json` (they now run in the weekly rest tier). Seconds are measured test-seconds at
the last nightly (e7d792b, `tte-gate/nightly-results.json`).

| Spec | Nightly s | Reason | Covering test |
| --- | --- | --- | --- |
| ability-fx.spec.ts | 426 | cosmetic aura, pop and burst presentation; no assertion beyond what the view tests pin | src/game/fx/ability-aura-view.test.ts, ability-aura.test.ts, ability-aura.snag-lash.test.ts |
| arcade-defence.spec.ts | 64 | guard shield, sparks, parry pop, trails are view output | src/game/fx/defence-view.test.ts, defence-fx.test.ts, defence-trail.test.ts |
| arcade-weather.spec.ts | 51 | weather badge, tint and particles are view output; rules are sim-tested | src/game/fx/weather-view.test.ts, weather-particles-view.test.ts, src/core/sim/systems/arcade/weather-rules.test.ts |
| arcade-trap.spec.ts | 22 | trap marker and cooldown view | src/game/fx/trap-view.test.ts, trap-paint.test.ts, src/core/sim/systems/arcade/trap.test.ts |

Estimate, important set summed test-seconds: 2729 to 2166 (-563, -20.6 percent), 67 to 63 files. Per `e2e-durations.json` (older costs):
1654 s to 1462 s. Kept as P1 on purpose: every spec with an `@smoke` tag (they stay in the set regardless of tier: responsive, arcade, match-end,
tour, pause-menu, arena-smoke, keyboard), specs cited in PARITY or TESTING (tester-mode, a11y-features, arcade-tag), online specs, and perf.
Remaining large P1 files (online-result 501 s, responsive 166 s, arcade-tag 145 s) are protected, so further cuts need per-test trimming.
