---
status: done
priority: medium
added: 2026-12-24
sim: yes
size: S
---

# cast-abort-fresh-press-measure-1224

Goal: Decide the Guard feint (cancel a swing or a fresh shot). Both halves are built dark behind CAST_ABORT_ENABLED, and the fresh Guard press they need is on main (0e69e1a01: a held Guard cancels nothing). What remains is the balance measure: 1v1 and 2v2 at 64 seeds, flag on against off, run by the coordinator. File the go-live only on GO; on NO-GO record it and stop.

Files: docs/design/dark-flags.md, ideas/brainstorm/archon-special-piece-behaviours.md

Test: none to add; src/core/sim/systems/arcade/cast-abort.test.ts already pins the held and fresh cases.

Acceptance: Flag stays false, goldens and SIM_VERSION untouched, the ledger row carries the verdict (bar 5.0 pp).

## Outcome (2026-12-25): GO in 1v1 and 2v2

Measured from main 822191297 with only the flag flipped (throwaway worktree), 17664 matches per mode, 1472 games per hero. 1v1 against the recorded 64-seed baseline: largest move lavax +1.5 pp. 2v2 on seed base 1001 against a flag-off run of the same commit and seeds: hyalia +2.5, abyssor -2.0, every other hero under 2.0. Bar 5.0 pp. How often the computer cancels a swing was not counted, so this does not show how strong the feint is for a player. Go-live: [cast-abort-golive-1225](../brainstorm/cast-abort-golive-1225.md).
