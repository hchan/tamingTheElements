---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---

# The low-life edge grain stops short of the screen edges on a wide window

## Goal

The fight widens the game to a wide window, but the low-life grain was drawn in the middle 1280x720 frame only, so its
dense edge showed as two strips inside the picture and the real edges had none.

## Outcome

The grain is stretched over the view as it is now, on each update. Test: `src/game/scenes/hud-edge-grain-wide.dom.test.ts`
(failed before the fix). No browser run.

## Files

- `src/game/hud/hud-chrome.ts`
- `src/game/scenes/Hud.ts`
