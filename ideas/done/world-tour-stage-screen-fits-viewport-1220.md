---
status: done
class: bug
added: 2026-12-19
priority: high
---
# World Tour stage screen fits the viewport (world-tour-stage-screen-fits-viewport-1220)

Owner report (2026-12-19): the "Stage 1 of 9" screen was about 1760 px tall at 1900x995 (1361 at 1280x720), so the stage cards and Fight scrolled off.

## Outcome
- New lazy stylesheet `public/assets/css/tour-stage-fit.css` (loaded by `src/ui/screens/tour-select.ts`, desktop windows only: min-width 801, min-height 501). `#tourStage` is a flex column the window height; facts sit in three columns, portraits scale with vh, the route map SVG takes the leftover height, the nine stage cards are one row (five at 801-1100 px wide), Fight and Main menu stay visible. Phone rules are untouched.
- Spec `tests/e2e/tour-stage-fits-viewport.spec.ts` (long gate: layout, 4 viewports, no tag) asserts scrollHeight <= innerHeight and the last stage card bottom <= innerHeight at 1280x720, 1366x768, 1920x1080, 1900x995. On old main it failed at all four (scrollHeight 1361, 1382, 1766, 1760); after the change 4 passed on the PC. tour, tour-card-portraits, tour-map-regions and tour-tile-name-size specs still pass.
- Screenshots (real game, headless): `.scratch/shots/before-1280x720.png`, `before-1900x995.png`, `before-full-1900x995.png`, `after-1280x720.png`, `after-1900x995.png`.
- Other tour screens: hero select (`#tour` picker) and the versus splash fit at all four sizes (scrollHeight == innerHeight, probe). Result and victory screens not probed: see `ideas/brainstorm/world-tour-result-screens-fit-viewport-1220.md`.
