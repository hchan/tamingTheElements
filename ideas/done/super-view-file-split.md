---
status: done
added: 2026-11-29
---
# Split src/game/fx/super-view.ts (470 of 500 lines)

Move the element burst (SuperBurstState, BurstSpec, createBurst) into the sibling `super-burst-view.ts`; super-view re-exports `SuperBurstState`. Behaviour unchanged.

## Progress
- DONE slice (merged): further split (band art, fighter collection) if the file grows again

Done: merged on main as ebff086de Merge Merge split super-view burst module (super-view-file-split).
