---
status: done
priority: low
added: 2026-12-23
---

# Grouped action bar becomes the default (action bar S5)

## Problem

The grouped HERO / COMMON / TEAM action bar only showed behind `?ff=barGroups`; players got the flat row.

## Proposed fix

`ActionBarView` calls `groupSlots` for every non-mirror Arcade bar; the `arrange` hook, `wantsGroupedBar`, the Arena wiring and the flag doc row are removed. Cooldown renderer, keys, touch overlays and tooltips are unchanged.

## Test

`src/game/hud/bar-groups.test.ts` (view uses the grouped layout with no flag, every flat slot once, no overlap at 1280 px) and `tests/e2e/action-bar-groups.spec.ts`.

## Outcome

Done 2026-12-23: grouped bar is the default; flat row and flag retired. Real-game screenshots in the builder worktree `.scratch/bar-groups-default-s5-1223/` (Fiara 1v1 and a 2v2).
