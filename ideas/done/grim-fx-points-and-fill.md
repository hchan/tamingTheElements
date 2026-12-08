---
status: done
added: 2026-12-01
---

# grim-fx: tests for toPts, glowPair and softFill

## Problem

`src/game/fx/grim-fx.ts` exports `toPts`, `glowPair` and `softFill`, but `grim-fx.test.ts` only covers `mute`, `hash01`, `embers` and `gradeRgba`. The odd-length guard in `toPts` (`i + 1 < pts.length`), the additive blend set by `glowPair` and the four-layer stack of `softFill` are unpinned.

## Proposed fix

Add tests with a recording fake Graphics (records `fillStyle`, `fillPoints`, `setBlendMode`), no Phaser import and no sim change.

## Test

- `toPts` pairs up numbers, drops a trailing odd value, returns `[]` for empty input.
- `glowPair` sets blend mode 1 (ADD) on the glow only and returns both objects.
- `softFill` makes 4 `fillPoints` calls, closed, last at 0.34 scale about the centre with alpha 0.07 x alpha.
- Mutation check: break the `i + 1 < pts.length` guard and see a test fail.
