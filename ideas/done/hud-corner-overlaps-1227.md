---
status: done
added: 2026-12-27
sim: no
size: S
blocked-by: none
priority: medium
class: bug
---

# hud-corner-overlaps-1227

Goal: fix two overlaps seen in real-game pictures.

1. The fullscreen button (top right of the stage) covers the top of the right fighter's portrait in the older health-words HUD
   (Replay Viewer, 1280x720).
2. The "Press to join in" box straddles the left edge of the results panel at the end of a fight.

Acceptance: each overlap has a test that fails on the old code, and before and after real-game pictures.

## Outcome

Done 2026-12-27. Test: `tests/repo/hud-corner-overlaps.test.ts` (4 of its 6 cases fail on the old code; all pass now).
Real-game pictures on the PC before and after, at 1280x720, 1024x576 and 1920x1080.

1. Portrait: at 1280x720 the button box (y 4 to 49) covered the portrait frame (y 40 to 100) by 9 px. `PORTRAIT_Y` 44 to 64 (both
   sides), so the frame starts at y 60 at 1280 wide and stays under the button down to a 1024 px wide canvas. Button unchanged. The
   normal fight HUD uses its own portraits and is unchanged.
2. Join box: still happened on main. It was placed at 2 percent of the window, so it started 2 px left of the panel at 1280 wide
   (x 26 against 28) and 197 px left at 1920 (x 38 against 235). The desktop results panel is now its positioning box.

Not changed: at 1024x576 the results page's last button row is partly below the fold (scrolls), before and after.
