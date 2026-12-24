---
status: done
priority: low
added: 2026-12-23
---

# Move move-backward and victory-still e2e checks to unit tests

## Progress

- 2026-12-23: builder claimed; mapping spec assertions to unit tests.
- 2026-12-23: mapping written; one new dom test file; specs untouched (a separate slice deletes them).

## Problem

tests/e2e/move-backward.spec.ts (199 s) and tests/e2e/victory-still.spec.ts (239 s) assert render logic that needs no browser.

## Proposed fix

Cover every assertion with a vitest test, then a separate slice deletes the specs. move-backward needed no new test; victory-still got one dom test file.

## Test

src/game/app/arcade-results-view.dom.test.ts (new) plus the existing tests in the Outcome table.

## Outcome

New: `src/game/app/arcade-results-view.dom.test.ts` (project dom; real results view plus the real lazy fx chunks, Image recorded). Verified to fail when the logic is broken: removing `dataset.hero` in victory-still.ts, swapping the main/side card selector in ko-still.ts and removing `dataset.hero` in ko-collapse.ts made 10 of 12 tests fail; restored.

| e2e spec assertion | unit test |
| --- | --- |
| move-backward: back-away plays walk frames in reversed order | src/game/views/pose-layer-sheets.test.ts:111 (plus locomotion.test.ts walkTimeBack/walkTimeFor, lines 148-189) |
| move-backward: back-away leans (rotation < 0, back blend > 0.9) | pose-layer-sheets.test.ts:156 (backOf > 0.9, east foe negative rotation), :147 (eases in); per-hero gaits locomotion.test.ts:190-240 |
| move-backward: walking toward is forward, back < 0.05 | pose-layer-sheets.test.ts:116 |
| move-backward: reduced motion keeps reversed order, rotation exactly 0 | pose-layer-sheets.test.ts:128; applyBackGait reduced locomotion.test.ts:234 |
| move-backward: no page errors | not a unit concern (collectErrors); no-throw paths covered by the above |
| victory-still: nothing fetched before the results screen (requestsBefore empty) | arcade-results-view.dom.test.ts:39 (`before` is 0), :63 |
| victory-still: glimmaw/umbrel/curomo/hyalia win, `.matchEndStill[data-hero]`, exactly one /victory/ request | arcade-results-view.dom.test.ts:39 |
| victory-still: umbrel/nykra/sindarosa/hyalia loses, `.matchEndKoStill[data-hero]` replaces the side card, one /ko/ request | arcade-results-view.dom.test.ts:63; player loss on the main card :73 |
| victory-still: rokcore loses, `.matchEndKoCollapse[data-hero]` | arcade-results-view.dom.test.ts:81 (collapse animation end state: ko-collapse.test.ts:49, :73) |
| victory-still: fiara loses, plain `.matchEndFace` stays, no collapse | arcade-results-view.dom.test.ts:89; gate ko-collapse.test.ts:10 |
| victory-still: image never loads keeps the portrait; hero without still fetches nothing | arcade-results-view.dom.test.ts:52 |
| victory-still: hyalia results buttons inside 1280x720 | still capped by height: arcade-results-view.dom.test.ts:39 (max-height in style) and ko-still.test.ts:24 (RESULT_STILL_SIZE); pixel layout itself needs a browser and is not asserted |
| victory-still: still fade-in finished, screenshots, SHOT_DIR | visual evidence only, not functional; ko-still fade is applied in applyKoStill (reduced-motion gate: saved-reduce-motion.dom.test.ts) |
| victory-still: per-hero rotation of which fights run (support/victory-still-rotation) | spec scaffolding, goes away with the spec |
