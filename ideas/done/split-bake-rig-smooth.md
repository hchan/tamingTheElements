---
status: done
added: 2026-12-01
---

# Split bake-rig-smooth.ts

## Problem

`tools/assets/bake-rig-smooth.ts` was 472 lines, over the keep-files-small target (about 400). It mixes the render pipeline (matrices, vertex build, rasteriser, box filter, bleed) with pure helpers (premultiplied cache, live grid cells, integer value noise, deformers).

## Proposed fix

Move the pure helpers (`PM_FULL`, `premultiplied`, `liveCells`, `hashQ`, `noiseQ`, `deformAt`) into `tools/assets/bake-rig-smooth-prep.ts`; `bake-rig-smooth.ts` imports them (about 379 lines). Code-only move: no output change, no asset re-bake.

## Test

`tests/repo/bake-rig-smooth-prep.test.ts` covers the moved functions; the existing `tests/repo/bake-rig-smooth.test.ts` (byte-exact bake expectations) stays unchanged and green.
