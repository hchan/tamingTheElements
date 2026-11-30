---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Owed-rerun ledger for specs committed unverified while the PC is down

Specs were committed UNVERIFIED while the PC was down: turn-flip-shots.spec.ts, picker-bar.spec.ts:87, waitUp online specs, terrain-chips-water, wraith shimmer, ring-plates water-slow.
Add tools/ci/owed-reruns.json that pc:gate and the coordinator read and run when the PC returns, clearing entries on green.
Test: a ledger entry is listed by pc:gate status and removed after a green rerun.

Sim: no
