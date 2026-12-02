---
status: done
added: 2026-12-01
---

# Split status-ring.ts: move the slow-plate painter out

## Problem

`src/game/fx/status-ring.ts` is 347 lines, over the keep-files-small target. The slow-plate painter (`slowPlateExtras`, the `SLOW_PLATE` and `SLOW_WATER` palettes and the shared painter callback types) is one cohesive chunk of about 65 lines.

## Proposed fix

Move that chunk to `src/game/fx/status-ring-slow.ts`; `status-ring.ts` imports it and re-exports `SLOW_PLATE` and `SLOW_WATER`, so public exports stay the same. No visual change, no new per-frame allocation. The original drops to about 281 lines.

## Test

`src/game/fx/status-ring-slow.test.ts` drives `slowPlateExtras` with recording callbacks: the cold plate order (fill first, glyph last, three motes), the water plate (brass fill, 12 ticks, no motes), and the re-export identity. Mutating a moved constant must fail it.
