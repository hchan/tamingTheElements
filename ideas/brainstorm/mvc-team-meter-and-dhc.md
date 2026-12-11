---
status: idea
added: 2026-11-12
sim: yes (team meter in SimState.teams; SIM_VERSION bump) | size: large | blocked-by: owner design call on METER_BAR and super archetypes
priority: medium
---

# Shared team meter and hyper combos

Source of the idea: Street Fighter II / Marvel vs Capcom. One meter for the team, stack levels, a delayed hyper combo that swaps heroes mid super. Check against the existing meter (METER_BAR) and super archetypes.

Merged 2026-12-10: mvc-delayed-hyper. Unique lines carried over: chain two supers in a row (delayed hyper) for extra damage, with a meter cost per level;
a team hyper where all three heroes act at once; check the chaining against the Super archetypes before design. Sim: super chaining and meter cost
(SIM_VERSION bump).

Progress (2026-12-10): dark data slice for the delayed hyper done (`ideas/done/delayed-hyper-dark-data.md`, `docs/design/delayed-hyper.md`); sim wiring, team hyper and the meter-bar call remain open.

Progress (2026-12-10): dark world-state context and `delayedHyperReady` done (`ideas/done/delayed-hyper-context-dark.md`); the call site, assist state and SIM_VERSION bump remain open.
