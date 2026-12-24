---
status: done
priority: low
added: 2026-12-23
---

# Unit tests for pseudo3d, round-gap, sfx and sprite-sheet e2e assertions

## Problem

Owner goal: full e2e under 30 min. Seven specs (pseudo3d-depth, pseudo3d-orbit, pseudo3d-rope, round-gap, sfx-wiring, sprite-sheets, sprite-sheets-fixture) assert view maths, banner order, sfx wiring and sheet resolution that need no browser.

## Proposed fix

Map every assertion to a unit test (new or existing); a later WP deletes the specs. No spec is edited here.

## Test

New: src/game/views/pose-depth.test.ts (extended), src/game/fx/defence-draw-root.test.ts, src/game/hud/round-announcer-gap.test.ts, src/game/audio/sfx-log.dom.test.ts, src/game/assets/sheet-morblass.test.ts. Each fails when its pinned logic is broken (DOLLY_MAX, TAU_OUT_MS, ROPE_GROW_TICKS, ropeGrow reduced, boxed dolly, K.O. PERFECT sub, sfxLog push, DIR_OF_DIR8).

## Outcome

| spec:line | unit test |
| --- | --- |
| pseudo3d-depth:54-66 Fiara peak depth>=0.9, dolly>1.04, body taller | src/game/views/pose-depth.test.ts (super depth journey, test 1) |
| pseudo3d-depth:67-75 release falls under 0.05 | pose-depth.test.ts (test 2); also pose-depth-state.test.ts:21 |
| pseudo3d-depth:78-88 Curomo boxed drops, never scales | pose-depth.test.ts (test 3); pose-depth.test.ts:64; pose-depth-state-more.test.ts:118 |
| pseudo3d-depth:90-101 reduced motion depth 0 | pose-depth.test.ts (test 4); pose-depth-state.test.ts:65 |
| pseudo3d-orbit:62-72 four motes, back>=1 and front>=1, sum 4 | src/game/fx/cc-fx-parts.test.ts:167 |
| pseudo3d-orbit:76-87 reduced motion 2 and 2, still | cc-fx-parts.test.ts:177 |
| pseudo3d-orbit:90-100 high contrast keeps the split | cc-fx-parts.test.ts:167 (the split is independent of contrast; the flag itself is a probe field: page-level, no unit equivalent, no surviving spec) |
| pseudo3d-rope:52-72 rope grows in, rootBack == rootFront, first < FULL, closes | src/game/fx/defence-draw-root.test.ts (reveal in step); defence-draw.test.ts:195; rope-arcs.test.ts:31,37 |
| pseudo3d-rope:75-90 reduced motion closed at once | defence-draw-root.test.ts (reduced); defence-draw.test.ts:214 |
| pseudo3d-rope:93-108 high contrast keeps both halves | defence-draw-root.test.ts (high contrast alone) |
| pseudo3d-rope:128-144 closed at pulse high and low points | defence-draw-root.test.ts (age 18 and 58); rope-arcs.test.ts:59 |
| round-gap:17-57 K.O. < result < ROUND 2 < FIGHT! | src/game/hud/round-announcer-gap.test.ts; sim gaps: core round.test.ts:65, round-match.test.ts:26 (the spec only measured, it set no timing limits) |
| sfx-wiring:11-17 menu click asks for click cue | src/game/audio/ui-sfx.dom.test.ts:13,33; sfxLog recording: sfx-log.dom.test.ts |
| sfx-wiring:19-24 hit cue `hit:<element>` | src/game/fx/event-fx.test.ts:107,115; sfx-log.dom.test.ts (format) |
| sprite-sheets:17-30 shipped manifest, only match atlases loaded, graded flag | src/game/assets/sheet-frames.test.ts:65; views/pose-sheets.test.ts:42,74,82; views/pose-layer-sheets.test.ts:6,18; fx/hero-grade.test.ts:77 |
| sprite-sheets:32-43 Morblass drawn from sheet:morblass, idle/SE | src/game/assets/sheet-morblass.test.ts |
| sprite-sheets-fixture:15-36 own row, mirror, legacy fallback, only curomo requested | src/game/assets/sheet-frames.test.ts:34,39,46,54; views/pose-layer-sheets.test.ts:18,32,45 |
| sprite-sheets-fixture upright (rotation <= 0.03) | views/pose-layer-sheets.test.ts:32 |

Not covered by a unit test: the page-level requests list (`sheetRequests`, console errors) and `settled()` teardown; no surviving journey spec checks them.

fully deletable: pseudo3d-depth, pseudo3d-orbit, pseudo3d-rope, round-gap, sfx-wiring, sprite-sheets, sprite-sheets-fixture
