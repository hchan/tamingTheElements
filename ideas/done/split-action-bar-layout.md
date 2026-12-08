---
status: done
added: 2026-12-01
---

# split-action-bar-layout

## Problem

src/game/hud/action-bar.ts was 454 lines, mixing Phaser-free layout helpers with the view code.

## Proposed fix

Moved constants, fitIcon, labelsFromBindings, elementIcon, readyEdge, fitTextScale, slotParts, cooldownProgress (and the icon sheet and tint tables) to src/game/hud/action-bar-layout.ts; action-bar.ts re-exports them (352 lines now, layout 121).

## Test

src/game/hud/action-bar-layout.test.ts (fitIcon, cooldownProgress); failed before the file existed; src/game/hud tests all pass.
