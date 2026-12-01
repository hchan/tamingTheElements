---
status: done
added: 2026-12-01
---

# Drop unused exports in src/game/fx batch 12

## Problem

13 names in six src/game/fx files were exported with zero uses outside their own file (checked with git grep -nw over src, tests, tools).

## Proposed fix

Drop the `export` keyword and keep each declaration: RockHitFx, NumberPool, ShockLayer, ShockState, SIGNATURE_POOL, SIGNATURE_SIZE, SignatureLayer, PUFF_R, Speck, SHADE_DEPTH, SHADE_TINT, MAX_SHADES, ShadeRect. Typecheck passed, so no export had to be kept.

## Test

`pnpm typecheck` and `pnpm gate:fast`.
