---
status: idea
added: 2026-12-18
priority: medium
sim: yes
---

# ice-blast-slow-fix-sim-1219

Goal: in `src/core/sim/systems/debuffs.ts` (`onProjectileHit`, `ice-blast`), apply the speed slow only when `addSlot` succeeds (make `addSlot` return a boolean), so a victim with all 8 status slots full is not slowed forever. Then flip the `it.fails` test in `src/core/sim/systems/debuffs.test.ts` (`KNOWN-BUG:ice-blast-slow-permanent-when-slots-full`) to a plain `it` and update the KNOWN-BUGS.md row.

Why: see `ideas/done/ice-blast-slow-permanent-when-slots-full.md`. Sim change: needs a SIM_VERSION decision (bump, or argue replays never fill 8 slots) and a golden and balance check (`golden:record` / `balance:compare` only with a stated reason). Needs the sim slot.

Acceptance: the pinned test passes as a plain `it`; goldens unchanged or re-recorded with a stated reason; SIM_VERSION decision written in the commit.
