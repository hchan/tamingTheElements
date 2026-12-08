---
status: done
added: 2026-12-01
---

# Combo chip touching the cut band's top edge stays visible

## Problem

`comboCutFade` in `src/game/hud/combo-cut.ts` hides a chip only when `bottom > band.top && top < band.bottom`. The strict comparisons mean a chip whose bottom ends exactly at `band.top` is visible. No test pins that boundary, so changing `>` to `>=` would pass the suite and hide chips that merely touch the band.

## Proposed fix

Add a boundary test in `src/game/hud/combo-cut.test.ts`: a chip spanning 150..200 with `band.top` 200 stays visible (fade 1), and one pixel lower (150..201) is hidden.

## Test

`corepack pnpm exec vitest run src/game/hud/combo-cut.test.ts`; mutate `bottom > band.top` to `>=` and see the new test fail.
