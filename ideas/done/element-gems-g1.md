---
status: done
sim: yes
added: 2026-11-28
priority: medium
---

# Element gems g1: gem table, placement, pickup

Design: [docs/design/element-gems.md](../../docs/design/element-gems.md). Do not re-decide; tune estimates with `balance:compare`.

Add `GEMS_ON` (false), GEM state block, dedicated sfc32 stream, mirrored placement with fallback slot table, matching-element pickup, used-kinds mask, `GemTaken` event, snapshot and `SIM_VERSION` bump. No power-up effects yet (kind is stored only). Tests: the 8 points in the design test plan. Files: src/core data, sim, snapshot, version.ts, index.ts. Goldens re-recorded with a stated reason.

Sim-blocked: yes
Size: M. Depends on: none

## Closed (2026-12-10)

Every item is on main: GEM block, placement, pickup and the `gemTaken` event in `src/core/sim/systems/arcade/gems.ts` (tests in `gems.test.ts`, shipped by element-gems-g1-slice), `GEMS_ON = true` in `src/core/data/gems.ts`, SIM_VERSION bump to 150 by element-gems-golive-slice (now 151) with goldens re-recorded.
