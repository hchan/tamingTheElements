---
status: in-progress
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The fight HUD keeps its old text sizes after a window resize

Pictures of an online fight whose pages started at 640x360 and were set to 1280x720 show names, health numbers and SUPER
text too large, with the health number over the foe ability row.

## Goal

A desktop player who resizes the window, goes full screen or starts in a small window sees HUD text sized for the window
he has now, and no HUD row covers another. No phone work.

## Cause

- The text boost (`phoneBoost`, `coreDisplayWidth` in `src/game/boot/viewport.ts`) is read once, when a label is made, and
  not again (noted and declined in ideas/done/size-options-leftovers-1224.md, item 2).
- The foe tray sits at a fixed height, so the boosted health words of a small window reach it even without a resize.
