---
status: done
priority: high
class: process
added: 2026-12-23
---

# Move status-ring, hit-mark-element, own-element-fx, terrain-chips-water assertions to unit tests

## Problem

Testing Trophy (full e2e under 30 min): status-ring (150 s), status-ring-water-slow (60 s), hit-mark-element (135 s), own-element-fx (81 s) and terrain-chips-water (72 s) assert render-model data that unit tests can pin.

## Proposed fix

Map every assertion to an existing or new unit test; change no source and no e2e spec. The deletion batch acts on the verdicts.

## Test

New: src/game/fx/super-burst-element.test.ts. Added cases in src/game/fx/hit-mark.test.ts, own-element-view.test.ts, terrain-view-chips.test.ts.

## Outcome

Earlier verdicts reused: ideas/done/e2e-trophy-move-status-ring-super-band-1223.md (status-ring, status-ring-water-slow), e2e-trophy-move-weather-overlap-1223.md (terrain chips), e2e-own-element-fx-trim-1223b.md, e2e-hit-mark-element-rotate-1223.md.

| spec | assertion | pinned by | verdict |
| --- | --- | --- | --- |
| status-ring | ring list, statuses in {5,6,7,9,10}, clear after expiry | status-ring-view.dom.test.ts:88 | deletable |
| status-ring | slow+tide stack | status-ring-view.dom.test.ts:103, status-ring.test.ts | deletable |
| status-ring | crops differ from no-status (shapes) | status-ring.test.ts:9 | deletable (pixel diff is page-level) |
| status-ring | tide motion held in reduced motion, drawn in motion | status-ring.test.ts:33, :42 | deletable |
| status-ring | plates lazy, once each | status-ring-art.test.ts:59 | deletable |
| status-ring | console errors | arena smoke | deletable |
| status-ring-water-slow | slow plate on water, amber tint | status-ring-art.test.ts:112, status-ring-view.dom.test.ts:109 | deletable |
| status-ring-water-slow | tick pixel counts (60/200) | status-ring-slow-more.test.ts:184, :209 (geometry) | deletable |
| hit-mark-element | foe HP falls after attacks | sim combat tests, not mark logic | trim: journey |
| hit-mark-element | mark has saturated pixels per element | hit-mark.test.ts new "body colours stay saturated" (4 cases), :7, :16, :27 | trim |
| hit-mark-element | burst element equals attacker element | super-burst-element.test.ts (new, 4 heroes, view wiring plus roster element) | trim |
| hit-mark-element | burst shape/colour per element | super-burst.test.ts:8, :32, super-burst-view.test.ts:60 | trim |
| hit-mark-element | screenshot length, console errors | none (sanity) | trim |
| own-element-fx | active team and kind, parts >= 5, reduced false | own-element-view.test.ts:102 and new "probe as the e2e read it"; own-element-fx.test.ts:42 | deletable |
| own-element-fx | age advances | own-element-view.test.ts:144 | deletable |
| own-element-fx | gone and 0 parts after leaving | own-element-view.test.ts new (parts 0) | deletable |
| own-element-fx | both teams show it | own-element-view.test.ts new | deletable |
| own-element-fx | heal pulse | own-element-view.test.ts:173, own-element-fx.test.ts:25 | deletable |
| own-element-fx | reduced motion static, ages advance | own-element-view.test.ts:199 and new reduced age case | deletable |
| terrain-chips-water | water words, labels >= 3, depths < -0.6 | terrain-water-stage-chips.test.ts:11 | deletable |
| terrain-chips-water | one chip shown, far chip alpha >= 0.9 | terrain-water-stage-chips.test.ts:24, terrain-view-chips.test.ts:21 | deletable |
| terrain-chips-water | fade near a fighter, head flip | terrain-view-chips.test.ts:192, :207 | deletable |
| terrain-chips-water | left wall inside view | terrain-view-chips.test.ts:167 | deletable |
| terrain-chips-water | right wall inside view | terrain-view-chips.test.ts new "at the right wall" | deletable |
| terrain-chips-water | alpha >= 0.9 at 140 ticks after words show | terrain-view-chips.test.ts:110, terrain-view-hint.test.ts | deletable |

Verdicts:
- status-ring.spec.ts: deletable.
- status-ring-water-slow.spec.ts: deletable.
- own-element-fx.spec.ts: deletable. tests/repo/test-tiers.test.ts uses own-element-fx as an example spec name: the deletion batch must repoint it.
- terrain-chips-water.spec.ts: deletable.
- hit-mark-element.spec.ts: trim to one journey test, "fire: plain hit and super burst render per element" in full motion (no UTC rotation, no reduced case): it is the only check that a real hit and a real super reach the mark and burst layers in a browser.

Proven to fail when the code breaks (temporary mutations, reverted): chipCentreX right clamp removed (right-wall test), own-element view limited to team 0 (both-teams test), `used = 0` removed (parts 0 and reduced age tests), super-view burst element hard-coded to fire (3 of 4 burst tests), air mark body greyed (saturation test and hue-family test).
