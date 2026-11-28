---
status: in-progress
added: 2026-11-27
---

# QA r40 leftover: terrain patch glyph legibility

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`. Terrain chip contrast was fixed on the pale gale stage (dark pills with a light border), and the sand banner pills read. On the rain stage the WATER +HP pill reads well, but the tile patches under the chips are faint, so the glyph inside each patch carries the meaning.

- Check whether the glyph inside each element patch (fire, water, air, earth) is readable on all four stages with real-game screenshots, not stills from a unit test.
- If a glyph is weak, raise its contrast through the existing terrain palette constants (one module), not by hand-tuned per-stage values.
- Visual work: needs a real-game screenshot before it is called done, and the art-director approves art changes.

## Screenshot result

Real game, PC job 20261128-075919-short-d3a828 (arcade-stage-floors.spec.ts, 4 passed, `-trap` shots): fire, water and air pads show a dark halo under the rune and the glyph reads on the busy floor (fire rune lit orange, water drop and air spiral readable, small tick marks around each). The halo is subtle on the pale air floor but legible. The earth shot shows only the crystal trap, no pad rune in frame, so earth was not judged. No defect.

## b86 tag pill cooldown at 17 px

Skipped: no existing spec reaches a tag cooldown cheaply (not attempted within the effort budget).
