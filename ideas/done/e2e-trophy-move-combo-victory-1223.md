---
status: done
priority: high
class: process
added: 2026-12-23
---

# Move combo-anchor, victory-still, super-band, hero-portrait assertions to unit tests

## Problem

Four e2e specs cost about 900 serial seconds (combo-anchor 396, victory-still 239, super-band 139, hero-portrait-shot 125) for assertions that are layout maths, view data and manifest facts. Testing Trophy: pin them below the browser so a later batch can delete the specs.

## Proposed fix

Earlier slices already moved most assertions (combo-anchor-moved.test.ts, super-band-sweep.test.ts, status-ring slice, arcade-results-view.dom.test.ts). This slice maps the remaining ones, adds `src/game/assets/portrait-rig-sheets.test.ts` for hero-portrait-shot and gives a verdict per spec.

## Test

`src/game/assets/portrait-rig-sheets.test.ts` (40 tests, ten portrait heroes). Fails with fitToBox's vertical scale broken (11 fail) or `lavax` removed from the painted-hero list (1 fail).

## Outcome

New test: `src/game/assets/portrait-rig-sheets.test.ts` (40 tests; ten heroes x four). Proven to fail with the code broken (fitToBox `sy` x 1.1: 10 fail; lavax dropped from PAINTED_HEROES: 1 fail; both restored). Other rows were moved by earlier slices; cited tests checked to exist.

| spec | assertion | pinned by | verdict |
|---|---|---|---|
| combo-anchor 1, 1280 and 1680 | anchor x in foe box, y at or above foe top; head within 1 px of projection; mode anchored; settled | src/game/hud/combo-anchor-moved.test.ts:73, :83 (3 camera views), combo-anchor.test.ts:116, :195 | deletable |
| combo-anchor 6 | frozen hold: live false, hits > 0, anchor kept when foe moves, head on kept anchor | combo-anchor-moved.test.ts:101; arcade-hud.test.ts:29 | deletable |
| combo-anchor 4 (2v2) | ceil > 120, natural top above ceil, top >= ceil - 1 | combo-anchor-moved.test.ts:132, :145; hud-combo-place.test.ts:210; combo-anchor.test.ts:169 | deletable |
| combo-anchor all | console errors empty, shots | page-level smoke, covered by every journey spec | deletable |
| victory-still glimmaw/umbrel/curomo win | nothing fetched before results, `.matchEndStill[data-hero]`, one /victory/ request | src/game/app/arcade-results-view.dom.test.ts:39, :63 | deletable |
| victory-still umbrel/nykra/sindarosa KO | `.matchEndKoStill[data-hero]`, one /ko/ request | arcade-results-view.dom.test.ts:63, :73 | deletable |
| victory-still hyalia fit | buttons inside 1280x720 | ko-still.test.ts:24 (RESULT_STILL_SIZE), arcade-results-view.dom.test.ts:39 (max-height); pixel fold is browser-only, low value | deletable |
| victory-still rokcore/fiara | collapse element, animation end state; plain face stays | arcade-results-view.dom.test.ts:81, :89; ko-collapse.test.ts:10, :49, :73 | deletable |
| super-band | band within rows 117..603, cost 0 / blocked case spares caster, clear slots, touch rects, reduced-motion zoom 1, Air title alpha 0/1 and held, Air rim | super-band-sweep.test.ts, super-band.test.ts, super-layout.test.ts, super-cinematic.test.ts, super-view-parts.test.ts (mapping in ideas/done/e2e-trophy-move-status-ring-super-band-1223.md) | deletable |
| hero-portrait-shot | drawn from own `sheet:<hero>`, frame name regex, every action and direction | portrait-rig-sheets.test.ts "draws every shown action..." (new); sheet-shipped-idle.test.ts | trim |
| hero-portrait-shot | ungraded | portrait-rig-sheets.test.ts "is never graded..." (new, all ten); hero-grade.test.ts:75 | trim |
| hero-portrait-shot | body height steady within 1 px | portrait-rig-sheets.test.ts "keeps one body size..." and "one visual box" (new) | trim |
| hero-portrait-shot | atlas lazy load swaps legacy strip for sheet in a real fight; World Tour team | wiring only a browser shows | keep one journey: `pax vs sindarosa: portrait sheets, steady body height, no missing frames` (drop the other four pairs and the rotation) |
