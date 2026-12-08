---
status: done
added: 2026-11-12
---

# PvP-only balance layer

Source of the idea: World of Warcraft arena PvP. WoW scales abilities in PvP separately from PvE. Keep World Tour (single-player) and Versus balance on separate tuning tables so tuning one never breaks the other.

## Progress

- 2026-11-29: added `src/game/app/mode-scaling.ts` (World Tour and Versus damage/heal per-mille tables plus `scalingPermille` and `scaleAmount`) with unit tests. All values are neutral (1000), nothing reads them yet.
- Remaining: sim wiring in damage and heal resolution, non-neutral tuning, balance:record. This is a separate sim WP, held while the night is not pushed.
