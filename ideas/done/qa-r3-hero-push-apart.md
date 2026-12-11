---
status: done
added: 2026-11-28
priority: medium
---

# Hero push-apart in melee

Split from qa-r3-label-clutter (the rest of that item shipped). Heroes overlap in melee with no separation (earth1-1hit.png), so two fighters can stack on one spot. Fix idea: a soft push-apart so overlapping fighters slide apart over a few ticks.

Sim change: there is no separation logic in src/core. Note: sim change, held until after the nightly push and SIM_VERSION bump. Needs a determinism review and golden re-record with a stated reason.

Done: SIM_VERSION 126, `pushApart` (src/core/sim/systems/arcade/push-apart.ts), `PUSH_APART_PX` 2, FUN-DESIGN 2.3b. Arcade only.
