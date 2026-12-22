---
status: done
added: 2026-12-20
priority: high
class: process
---

# e2e slice 3 follow-ups: tutorial-hero-drill, tester-mode, tour specs

Owner: shrink the nightly e2e tier; DOM-only checks belong in vitest. Removed from Playwright (each already pinned by a fast test, cited):

- tutorial-hero-drill: "hero panel Details then Practise" (hero-lesson.dom.test.ts Practise click sets `#tutorial?hero=`, router.test.ts keeps the query), "unknown hero slug" (hero-drill-steps.test.ts `drillHeroFromHash` ignores `nobody`), "one Snag hit completes only the Snag step" (new curomo case in hero-drill-steps.test.ts). Kept: the real-keys curomo drill.
- tester-mode: "off by default and the Settings checkbox turns it on" (settings-tester.dom.test.ts, badge.dom.test.ts). Kept: all fight, replay and layout tests.
- tour-card-portraits: whole spec removed (tour-select.dom.test.ts asserts every `.tsFace` uses `Large.png`; the spec only added a screenshot attachment).
- tour-map-regions: region and path text asserts dropped (tour-map.dom.test.ts "tourMapView regions"); the SVG size checks need real layout and stay.

Estimated seconds saved per full nightly run (estimate, from e2e-durations.json): tutorial-hero-drill 25, tester-mode 10, tour-card-portraits 4, tour-map-regions about 1; total about 40 s. Left alone (need real layout or a fight): tour-tile-name-size, tour-splash-bench-layout, tour-stage-fits-viewport, tour-result-screens-fit-viewport, tour.spec, tour-win, tour-windup, tour-challenges-*.

Guard files updated: tests/repo/fixtures/e2e-raw-waits.json tester-mode floor 75 to 70 (five expects moved to dom), e2e-durations.json, test-tiers.json. Remaining red in the repo guards belongs to the other trimming builder's specs (first-run-hint, match-end, weather-particles, roster24-shot) and was red before this change.

## Outcome

Shipped: 773f56640.
