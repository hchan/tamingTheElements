---
status: done
priority: low
added: 2026-12-23
---

# Move combo-anchor and hero-scale e2e checks to unit tests

## Problem

tests/e2e/combo-anchor.spec.ts (about 396 s) and tests/e2e/hero-scale.spec.ts (about 190 s) check maths that unit tests can pin (Testing Trophy: e2e under 30 min).

## Proposed fix

Cover every assertion with vitest (new file src/game/hud/combo-anchor-moved.test.ts plus existing tests, see the table). The specs are deleted by a separate slice.

## Test

src/game/hud/combo-anchor-moved.test.ts, plus the existing files named in the Outcome.

## Progress

- 2026-12-23: read both specs, mapped assertions, new test file written and shown to fail on broken logic.

## Outcome

New test: `src/game/hud/combo-anchor-moved.test.ts` (6 tests). Each was shown to fail with the logic broken (projectToHud offset, victimAnchor headX, anchorCombo freeze guard, comboCeil rect handling). Console-error expects (`collectErrors`, `errors toEqual []`) and screenshots are page-level checks with no unit-test meaning; the sim-driven setup (comboTo, place, camera settle) is replaced by direct model/HUD calls.

| e2e assertion | unit test |
|---|---|
| combo 1: anchor x within foe box (ax >= f.x, <= f.x+w) | combo-anchor-moved.test.ts:73 (victimAnchor) |
| combo 1: anchor y at or above foe top | combo-anchor-moved.test.ts:73 |
| combo 1: headX / headY within 1 px of projected anchor, 1280 and 1680 | combo-anchor-moved.test.ts:83 (HudCombo.boxes, 3 camera views each) |
| mine(): mode is 'anchored' on desktop | combo-anchor-moved.test.ts:83; comboMode in combo-anchor.test.ts:116 |
| settled(): counter eases and reports settled | combo-anchor.test.ts:195; combo-anchor-moved.test.ts:101 (settled true) |
| combo 6: frozen counter live false, hits > 0 | combo-anchor-moved.test.ts:101; arcade-hud.test.ts:29 |
| combo 6: ax/ay unchanged when foe moves away | combo-anchor-moved.test.ts:101 |
| combo 6: head x within 1 px of kept anchor projection | combo-anchor-moved.test.ts:101 (after a camera change) |
| combo 4: ceil > 120 with bench chips | combo-anchor-moved.test.ts:132; hud-combo-place.test.ts:210 |
| combo 4: natural top above ceiling (clamp exercised) | combo-anchor-moved.test.ts:132, :145 |
| combo 4: counter top >= ceil - 1 | combo-anchor-moved.test.ts:132, :145; combo-anchor.test.ts:169 |
| hero-scale: hero >= 18% of picture height at the settled framing | views/hero-scale.test.ts:105 (and :109 widest framing, :112 constants) |
| hero-scale: camera zooms (camZoom > 0.9) | live camera reaching the zoom is the one page-level item; zoom maths is in hero-scale.test.ts:105 |
| WALL-3a: drawn box not past a wall at either wall (spill 0) | views/hero-scale.test.ts:19 (wall tuck), :41-:71 (boxSpanX incl. lean), :78-:86 (clampSpanX), :118 (wallSettleX) |
| WALL-3a: rows/hits/leaned >= thresholds | evidence preconditions of the loop, not product assertions |
