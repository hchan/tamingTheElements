---
status: done
added: 2026-12-01
---

# Split void-stage.ts painters into a sibling module

## Problem

`src/game/views/void-stage.ts` was 388 lines, mixing scene wiring (textures, mount, per-frame update) with pure 2D-canvas shape painters (glowAt, poly, monolith, watcher) and the deterministic hash they use.

## Proposed fix

Move the scene-free painters and `voidHash` into `src/game/views/void-stage-paint.ts`; `void-stage.ts` re-exports `voidHash` so its public API is unchanged. No visual change, no per-frame allocation added (the painters run once at texture build).

## Test

`src/game/views/void-stage-paint.test.ts` drives the moved helpers with a recording fake 2D context: `poly` emits moveTo/lineTo/closePath, `glowAt` scales by ry/rx and fills, `watcher` draws a lit charm only when `lit`, `monolith` draws a rune only for tall slabs with a high hash. `void-stage.test.ts` keeps covering the re-exported API.
