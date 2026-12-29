---
status: done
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
- The tag words, the floor words and the weather plates were sized once too (found by the first PC picture run after the
  first fix). The online screen is not different: it is the same fight HUD.

## Outcome (2026-12-29)

The HUD now re-reads its word sizes each frame and lays out again what depends on them: life rows, super meter, round pips,
round words, action bar, tag words, floor words and badge, weather plates. The foe ability row sits under the foe's health
words. This reverses the decline of item 2 in size-options-leftovers-1224.md.

Tests: `src/game/hud/hud-window-resize.test.ts`, `src/game/scenes/hud-window-follow.dom.test.ts`,
`src/game/hud/tag-view.test.ts`, `src/game/fx/terrain-view-parts.test.ts`.

Not changed: the foe ability row keeps its 10px unscaled words, so it is very small in a 640x360 window. The Cinematic skip
label and the round-result words are sized when they appear.
