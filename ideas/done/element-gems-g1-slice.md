---
status: done
priority: low
added: 2026-12-08
sim: yes
---

# Element gems G1 slice: GEM block, placement, pickup

Slice G1 of ideas/brainstorm/element-gems-g1.md (design: docs/design/element-gems.md). Adds `GEMS_ON` (false), the zero-length-when-off `SimState.gems` block, mirrored placement with fallback slots from the `gems.place.<round>` stream, matching-element pickup, per-team used-kinds mask, the `gemTaken` event (87) and snapshot support (the block is in stateArrays). No power-up effects. No SIM_VERSION bump: with the flag off the block is empty, so no hash or golden moves; the bump belongs to the slice that turns gems on.
