---
status: idea
added: 2026-11-29
---
# Split src/game/fx/super-view.ts (470 of 500 lines)

Move the element burst (SuperBurstState, BurstSpec, createBurst) into the sibling `super-burst-view.ts`; super-view re-exports `SuperBurstState`. Behaviour unchanged.

## Progress
- OPEN slice: further split (band art, fighter collection) if the file grows again
