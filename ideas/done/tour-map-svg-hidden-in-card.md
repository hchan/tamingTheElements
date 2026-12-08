---
status: done
added: 2026-11-29
---

# Tour map SVG picture is not visible on the stage card

The sf-world-map-tour slice 2 screenshot of `#tourStage` shows the pin tiles and the new regions strip, but not the winding-path SVG
(`#tourMap svg`); it appears hidden by CSS. Decide: show the SVG path with region labels (needs art/layout pass), or drop the SVG. Also
a mid-tour screenshot (partial/cleared regions) is still owed; this slice only captured stage 1.

Progress 2026-11-29: decided to show it. Removed the `#tourStage.tsGrim #tourMap > svg { display: none !important; }` rule in public/assets/css/tour-select.css; tour-map-regions.spec.ts asserts a non-zero svg box (stage 1 and mid-tour). Branch tour-map-svg-hidden-in-card.

Progress (2026-11-29, stale sweep): SVG shown and spec asserts it; moved to done.
