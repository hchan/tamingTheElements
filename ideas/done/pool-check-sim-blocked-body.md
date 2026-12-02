---
status: done
added: 2026-12-02
---

# pool:check treats body Sim-blocked: yes as sim

## Problem

pool:check did not treat an idea whose body says `Sim-blocked: yes` as a sim brief.

## Proposed fix

Changed tools/ci/pool-check.ts, pool-check-sim.ts and pool-check-next.ts to detect the body marker; the same commit marked element-gems g1/g2/g3/g5 as sim: yes.

## Test

tests/repo/pool-check-sim-blocked-body.test.ts (new).
