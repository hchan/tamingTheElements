---
status: done
added: 2026-11-27
---

# Menu showcase: left dragon cropped by the viewport

Source: QA r49 (r48 #1 remnant), `menu-desk-late.png`.

At desktop, the left dragon in the main menu hero showcase is still cut by the viewport edge. The dark dithered contour around the rock and the golem halo are already tracked in qa-r46 (b).

Next step: reposition or scale the left figure in the showcase layout so it sits fully inside the frame at 1280 and 1920 widths. Layout and CSS only (not main.css; the showcase module is the target).

Acceptance: real-game screenshots at 1280x720 and 1920x1080 show the full left dragon.

Shipped: flank heroes in menu-showcase.css are capped to the room beside the menu column (--sc-room), so the left dragon fits at 1280 and 1920 (dom test pins it).
