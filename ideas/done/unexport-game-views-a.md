---
status: done
added: 2026-12-01
---

# Drop unused exports in src/game/views (cc-pose, character-view-parts, floor-rim, fx-draw-tweaks, hero-scale)

## Problem

Eight names were exported but used only inside their own file (checked with `git grep -lw` over src, tests, tools): CcStyle, SOFT_GLOW_KEY, FloorRim, FxDrawTweak, FxDrawResult, FRAME_BOX_KEY, BoxedFrame, BodyAnchor.

## Proposed fix

Drop `export`, keep the declarations. Done; all eight unexported, none kept.

## Test

`pnpm typecheck` and eslint on the 5 files pass; `gate:fast` run.
