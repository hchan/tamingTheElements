---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# Arena floor art round 2 minors, rest (air Echo rim, gale telegraph, gale border screenshot; super-air shot is done in arena-floor-art-r2-minors)

## Problem

Art review round 2 of the arena-floor work left one minor open: (3) the super-air shot has had no art pass. (Done 2026-12-07: items 1 and 2 by the numeric Echo-on-air and gale-fill cases in tests/repo/arena-floor-contrast.test.ts, both above threshold so no view change; item 4 by the gale-border shot in tests/e2e/arcade-floor-contrast-shots.spec.ts.) Related but separate ideas: arena-floor-contrast-air-water, arena-floor-look-after-noise-fix.

## Proposed fix

Give the super-air shot an art pass in the roster style, checked against a real-game screenshot (play-local skill) on the air arena.

## Test

A screenshot of the super-air shot in the builder report; tests/repo/arena-floor-contrast.test.ts stays green.

## Progress

- DONE slice: items 1, 2 and 4 (already on main, see Problem).
- DONE slice (4acb941cc on main, test tests/repo/arena-floor-contrast.test.ts, closed 2026-12-10 above): item 3, super-air shot art pass; art plus real-game screenshot only (no Node-testable code change), owed to an e2e/screenshot builder.

Closed 2026-12-10: evidence ideas/done/arena-floor-art-r2-minors.md (item 3, bandFill in src/game/fx/super-view-parts.ts) plus tests/repo/arena-floor-contrast.test.ts (items 1, 2, 4).
