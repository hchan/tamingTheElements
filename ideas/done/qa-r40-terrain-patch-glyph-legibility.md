---
status: done
added: 2026-11-27
shipped: glyph legibility verified by real-game screenshots (merge "Merge owed screenshot verdicts and hazard overlap spec (idea-b106)", d233b5c0b)
---

# QA r40 leftover: terrain patch glyph legibility

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`. Terrain chip contrast was fixed on the pale gale stage (dark pills with a light border), and the sand banner pills read. On the rain stage the WATER +HP pill reads well, but the tile patches under the chips are faint, so the glyph inside each patch carries the meaning.

- Check whether the glyph inside each element patch (fire, water, air, earth) is readable on all four stages with real-game screenshots, not stills from a unit test.
- If a glyph is weak, raise its contrast through the existing terrain palette constants (one module), not by hand-tuned per-stage values.
- Visual work: needs a real-game screenshot before it is called done, and the art-director approves art changes.

## Screenshot result

Real game, PC job 20261128-075919-short-d3a828 (arcade-stage-floors.spec.ts, 4 passed, `-trap` shots): fire, water and air pads show a dark halo under the rune and the glyph reads on the busy floor (fire rune lit orange, water drop and air spiral readable, small tick marks around each). The halo is subtle on the pale air floor but legible. The earth shot shows only the crystal trap, no pad rune in frame, so earth was not judged. No defect.

Earth follow-up (b109): earth patches are not drawn by `drawPad` at all (`terrain-view-draw.ts` sends stage 3 to `drawRock` in `terrain-props.ts`), so there is no rune or halo to judge by design. The spec now also takes an `-patch` shot with the hero placed on the first patch (PC job 20261128-081424-short-4ef9b7): the earth patch reads as a warm sand glow with the "SAND +20%" chip and "SAND 8" banner carrying the meaning; no rune, no defect found. If an earth glyph is wanted, that is a new idea in terrain-props.ts, not a halo fix.

## b86 tag pill cooldown at 17 px

Skipped: no existing spec reaches a tag cooldown cheaply (not attempted within the effort budget).
