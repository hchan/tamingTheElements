---
status: done
added: 2026-12-02
sim: no
size: S
---
# Hero tile Locked/Done badges: check they do not overlap the tile name

## Problem
The branch for hero-badges-min-text raised the "Locked" badge (`.heroTile[aria-disabled='true']::after`) and `.heroTileDone` to a 14 px floor in
`src/ui/styles/picker-min-text.css`. They sit in the tile's top-right corner. No e2e screenshot shows either badge, so nobody has checked that
they stay clear of the tile icon and name at 1280x720. `.heroFlag` is styled but may never be created in TS (dead CSS).

## Proposed fix
Add a screenshot spec that reaches a picker state with a Locked and a Done tile at 1280x720, saves a PNG, and asserts the badge bounding box does not
intersect the name box. If they overlap, adjust tile padding or badge position in the per-screen CSS (not the floors). Report whether `.heroFlag` is unused.

## Test
New small e2e spec (picker screenshot plus DOM bounding-box assertion), run via `pnpm e2e -- <spec>` on the PC.

## Findings (done)
Verdict: badges did not cover the name, but both covered the top-right weapon icon and the Done chip collided with the "You 1" pick flag. Fixed in 07-hero-grid.css / 08-hero-panel.css (centred over lower face). `.heroFlag` is styled (07-hero-grid.css, picker-min-text.css) but no TS creates it: dead CSS, left in place. No TS sets aria-disabled on a hero tile, so the Locked pill is unreachable in the app today.
