---
status: done
added: 2026-11-28
priority: medium
---

# Training: infinite meter needs a sim hook

## Goal
The Training panel's "Infinite meter" toggle does nothing in the live match. Find the smallest sim-side hook (a flag or a per-tick refill command from the app, no new state in goldens) and wire `onChange` to it.

## Sim-blocked
yes (src/core)

## Done
No core change needed: `ArenaLaunch.tickCheats` (applied in Arena.advance before `step`, reusing `applyTickCheats` arcadeMeter) driven by `TrainingSession.setInfiniteMeter`. No goldens or SIM_VERSION move.
