---
status: done
added: 2026-11-27
---

# Tour splash: fighter names and bench labels at 1280x720 (desktop)

Split from qa-r40-phone-and-tour (closed 2026-11-27; the rest of that file was phone-only).

r40 screenshot ~/claudetmp/qa-r40/s/tour-card1.png showed the Tour splash "Your team" strip at 1280x720 with the element labels "ROKCORE (EARTH)" and "CUROMO (WATER)" overlapping each other.

Checked against main (2026-11-27, code only, no browser run): the bench labels are now plain `vsBenchName` spans with the name only (no "(ELEMENT)" suffix) in `src/ui/screens/tour.ts`, and `#tourSplash .vsName` uses `overflow-wrap: anywhere` in `src/ui/styles/main/11-tour-splash.css`. The collision may already be gone, so this is unconfirmed.

Next step: take a real-game screenshot of the Tour splash at 1280x720 (headless, play-local skill). If the names still collide, fix the bench strip layout (wrap or stack the name under the portrait) and add a DOM test; if not, close as already fixed with the screenshot path.

## What shipped

Already fixed on main: a real 1280x720 screenshot shows the bench labels side by side without overlap; tests/e2e/tour-splash-bench-layout.spec.ts now pins that (no box overlap, inside the viewport) (idea-b114).
