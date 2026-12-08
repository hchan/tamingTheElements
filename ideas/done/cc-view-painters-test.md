---
status: done
sim: no
size: S
added: 2026-11-29
---

# cc-view-painters has no direct test

`src/game/fx/cc-view-painters.ts` (351 lines) was only reached through `cc-view.test.ts` probe counts; no test imported it or checked a draw call. Add `cc-view-painters.test.ts` with a recording fake Graphics and Image: lines per kind, crack rays, ring, puff, status read-out, and the hero visit.

Merged: 131112486 (Merge cc-view-painters tests (cc-view-painters-test))
