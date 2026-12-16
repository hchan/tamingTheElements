---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of core pure helpers, batch 2

18 one-line hand mutations (perl, then `git checkout -- <file>`) over compare, aabb, net/advantage, net/pacing, data/size and board/power-points, none in an earlier probe. No production edits kept.
Tests: `src/core/util/core-pure-2-mutation-probes.test.ts` (12 cases); every mutation turns it red. Three survived the first draft and got sharper cases:
ADV_WINDOW 16 to 15 (distinct samples across the wrap), CatchUp debt `+ 1` to `+ 2` (owed is 1 after one stalled tick), mirrorSquare `- 1 - x` to `- x` (exact reflected square).
Others killed: compare tie and sign, all aabb edge comparisons, Math.round, pacer threshold and modulo, repay without debt, speed and root floors, width ceil, dead pieces holding points.
