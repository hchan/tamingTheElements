---
status: idea
priority: medium
added: 2026-12-24
sim: yes
size: S
---

# cast-abort-fresh-press-measure-1224

Goal: Decide the Guard feint (cancel a swing or a fresh shot). Both halves are built dark behind CAST_ABORT_ENABLED, but abortSwings and abortShots test held Guard, so the AI's Guard reflex can cancel its own shot. Require a fresh Guard press, then measure 1v1 and 2v2 at 64 seeds, flag on against off, run by the coordinator. File the go-live only on GO; on NO-GO record it and stop.

Files: src/core/sim/systems/arcade/cast-abort.ts, src/core/sim/systems/arcade/cast-abort.test.ts, docs/design/dark-flags.md, ideas/brainstorm/archon-special-piece-behaviours.md

Test: src/core/sim/systems/arcade/cast-abort.test.ts: Guard held since before the cast cancels nothing, a fresh press does; the held case fails on main.

Acceptance: Flag stays false, goldens and SIM_VERSION untouched, the ledger row carries the verdict (bar 5.0 pp).
