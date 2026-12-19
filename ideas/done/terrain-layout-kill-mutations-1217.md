---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Kill three surviving terrain-layout.ts mutations

New test file src/core/sim/systems/arcade/terrain-layout-pins.test.ts: exact stage, first-draw and second-draw layouts pinned for seeds 1, 2, 8, 13, 99 (measured twice, stable), plus a stale-patch-ints check after a smaller redraw.

Each mutation was applied by hand to terrain-layout.ts, shown red, and reverted with git checkout:

1. Count span: `rng.int(TERRAIN_COUNT_SPAN)` -> `rng.int(TERRAIN_COUNT_SPAN - 1)`. Red: pinned draws for seeds 1, 2 and 8.
2. Generation counter: `a[GEN] = (a[GEN] ?? 0) + 1` -> `+ 2`. Red: pinned draws for seeds 1, 2, 8, 13, 99 (the existing terrain-layout.test.ts "counts each draw" and "lands the swap exactly at its due tick" also fail; only terrain-weather and terrain-rounds missed it).
3. Patch copy: (a) `a.set(placed, P0)` -> `a.set(placed.slice(0, 4), P0)`: red in all pinned draws. (b) deleting `a.fill(0, P0, P0 + PATCH_MAX * 4)`: red only in "a smaller redraw leaves no stale patch ints behind the new ones" (readers use patchCount, so the stale ints are invisible to the layout pins; no equivalent mutant, only that test sees it).

No production change.
