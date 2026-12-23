---
status: done
priority: medium
added: 2026-12-22
parent: mvc-team-meter-and-dhc
---

# Delayed hyper S7: flip DELAYED_HYPER_ENABLED (SIM_VERSION 174)

Source: [mvc-team-meter-and-dhc](../brainstorm/mvc-team-meter-and-dhc.md), slice S7 of [docs/design/delayed-hyper.md](../../docs/design/delayed-hyper.md).

Flip the flag to true, bump SIM_VERSION by 1, add the DETERMINISM note, move the chained-superStarted rule into
`src/core/sim/sim-property-checks.ts`, re-record goldens only if the diff is header-only, `balance:compare` expects 0 deltas (AI knob off).

## Outcome (2026-12-22)

Flag true, SIM_VERSION 174, DETERMINISM note, chained-superStarted property rule added in `src/core/sim/sim-property-checks.ts`. All 16 replay
fixtures re-recorded (`golden:record` classic and `--ruleset arcade`): header-only (simVersion 173 to 174), checked with a word diff. Reason: delayed
hyper go-live, no scripted match chains (AI knob off). `balance:compare`: Classic 0 deltas; Arcade 1v1 and 2v2 show small deltas (max +1.3 pp,
+2.2 pp) that are identical with the flag forced off, so they are baseline drift on main, not this flip; baselines not re-recorded.
Tests: `src/core/sim/systems/arcade/super-dhc.test.ts`, `delayed-hyper.test.ts`, `src/core/data/arcade-delayed-hyper*.test.ts`,
`tests/repo/delayed-hyper-doc.test.ts`, `dark-flags-ledger.test.ts`, `docs-claims-batch-12-1218.test.ts`; full `src/core` and `--project repo` green.
