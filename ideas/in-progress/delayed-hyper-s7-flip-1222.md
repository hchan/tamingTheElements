---
status: in-progress
priority: medium
added: 2026-12-22
parent: mvc-team-meter-and-dhc
---

# Delayed hyper S7: flip DELAYED_HYPER_ENABLED (SIM_VERSION 174)

Source: [mvc-team-meter-and-dhc](../brainstorm/mvc-team-meter-and-dhc.md), slice S7 of [docs/design/delayed-hyper.md](../../docs/design/delayed-hyper.md).

Flip the flag to true, bump SIM_VERSION by 1, add the DETERMINISM note, move the chained-superStarted rule into
`src/core/sim/sim-property-checks.ts`, re-record goldens only if the diff is header-only, `balance:compare` expects 0 deltas (AI knob off).
