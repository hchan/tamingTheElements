---
status: in-progress
added: 2026-11-27
---

# QA r40 leftover: terrain patch glyph legibility

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`. Terrain chip contrast was fixed on the pale gale stage (dark pills with a light border), and the sand banner pills read. On the rain stage the WATER +HP pill reads well, but the tile patches under the chips are faint, so the glyph inside each patch carries the meaning.

- Check whether the glyph inside each element patch (fire, water, air, earth) is readable on all four stages with real-game screenshots, not stills from a unit test.
- If a glyph is weak, raise its contrast through the existing terrain palette constants (one module), not by hand-tuned per-stage values.
- Visual work: needs a real-game screenshot before it is called done, and the art-director approves art changes.
