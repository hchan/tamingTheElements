---
status: idea
added: 2026-11-28
priority: medium
---

# Training: infinite meter needs a sim hook

## Goal
The Training panel's "Infinite meter" toggle does nothing in the live match. Find the smallest sim-side hook (a flag or a per-tick refill command from the app, no new state in goldens) and wire `onChange` to it.

## Sim-blocked
yes (src/core)
