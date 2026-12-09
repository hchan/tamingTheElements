---
status: idea
sim: yes
added: 2026-11-28
priority: medium
---

# Element gems g1: gem table, placement, pickup

Design: [docs/design/element-gems.md](../../docs/design/element-gems.md). Do not re-decide; tune estimates with `balance:compare`.

Add `GEMS_ON` (false), GEM state block, dedicated sfc32 stream, mirrored placement with fallback slot table, matching-element pickup, used-kinds mask, `GemTaken` event, snapshot and `SIM_VERSION` bump. No power-up effects yet (kind is stored only). Tests: the 8 points in the design test plan. Files: src/core data, sim, snapshot, version.ts, index.ts. Goldens re-recorded with a stated reason.

Sim-blocked: yes
Size: M. Depends on: none

## Remaining (swept 2026-12-08)

On main only the presentation-side data model: `src/game/app/gem-powerups.ts` (`GEMS_ON = false`, power-up lists, `canPickGem`, `pickKind`, tests). Nothing in `src/core`: no GEM state block, sfc32 stream, placement, pickup, `GemTaken` event, snapshot or `SIM_VERSION` bump. All of the sim work above is still open.
