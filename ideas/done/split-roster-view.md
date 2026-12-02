---
status: done
added: 2026-12-02
---

# Split roster-view.ts (render helpers)

sim: no, size: S.

## Problem

`src/ui/screens/roster-view.ts` is 435 lines. It mixes the pick-flow glue (input, locking, aim) with the pure-ish rendering of stack rows, grid tile chips and row element tags.

## Proposed fix

Move `stackRows`, `renderTiles`, `tagRows` and the side-name text into a new sibling `roster-render.ts` that takes a narrow `RenderView` interface (the `Ctx` fields it reads) instead of the whole `Ctx`. `roster-view.ts` keeps its public exports and calls the helpers. No behaviour, DOM or keyboard change.

## Test

`roster-render.dom.test.ts` checks the row states and ids, tile chip text per mode (versus the computer and local), cursor chips and `data-element` tags. Mutation check: break one branch and the test fails.
