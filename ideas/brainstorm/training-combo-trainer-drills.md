---
status: idea
priority: medium
sim: yes
size: M
added: 2026-12-10
---

# training combo trainer drills

Split from [sf-training-mode](../done/sf-training-mode.md): the only open slice. Combo trainer drills need sim-side dummy options (for example forced guard or hit-stun reactions per drill), which changes the sim, so bump SIM_VERSION and re-record goldens with a stated reason. View-only combo readout already exists (src/game/app/training-combo.ts).

Acceptance: a drill row in the Training panel sets a dummy option in src/core; unit test fails without it; SIM_VERSION bumped.

Progress (2026-12-10): view slice done, see [training-combo-drills-view-slice](../done/training-combo-drills-view-slice.md). The dummy is an Agent, so drills needed no sim change; a sim-side hit-stun option (forced reaction inside src/core, dark-flagged) stays open.

Progress (2026-12-10): sim slice done, see [training-combo-trainer-drills-sim](../done/training-combo-trainer-drills-sim.md): default-off flag `xTrainingHitStun` (forced hit-stun on the dummy), set by the Standing 5-hit drill; no SIM_VERSION bump because it is dark. Open: a forced-guard sim option (not needed so far) and the original acceptance line's SIM_VERSION bump no longer applies.
