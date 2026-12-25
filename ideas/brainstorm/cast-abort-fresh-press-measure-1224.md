---
status: idea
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
