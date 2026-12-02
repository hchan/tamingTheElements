---
status: done
added: 2026-12-01
---

# Split cc-view-painters.ts: move line and ring painters out

## Problem

`src/game/fx/cc-view-painters.ts` was 351 lines, over the project's keep-files-small target (about 300). It mixes pooled-image painters (parts, puff), hero state reading and the Graphics-based line painters (gyre, strand, scuff lines, crack rays, ring).

## Proposed fix

Move the Graphics line painters (`drawLines`, `drawCrack`, `drawRing`, `lineStroke`, their colours and crack ray tables) to `src/game/fx/cc-view-line-painters.ts`, typed against a narrow `CcLineState` interface that `CcPaint` satisfies structurally (no import cycle). The original re-exports the three painters, so public exports and visuals are unchanged. Original drops to about 270 lines.

## Test

`src/game/fx/cc-view-line-painters.test.ts` drives the moved painters with a recording fake Graphics: segment budget accounting, gyre/strand/scuff stroke recipes, contrast mode swapping the glow for a dark under-stroke, crack ray count, and ring fade cut-off.
