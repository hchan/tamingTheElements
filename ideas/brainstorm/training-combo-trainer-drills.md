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
