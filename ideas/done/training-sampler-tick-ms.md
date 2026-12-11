---
status: done
sim: no
size: S
added: 2026-12-08
---

# Training sampler uses TICK_MS

`src/game/app/training.ts` sampled input with `setInterval(..., 20)`, a hardcoded copy of the 20 ms sim tick. Use `TICK_MS` from `@core/menu-index` (the menu-graph barrel) and the same constant in the training history dom test.
