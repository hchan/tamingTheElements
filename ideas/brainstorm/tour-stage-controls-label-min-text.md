---
status: idea
added: 2026-12-02
sim: no
size: S
---

# World Tour stage "Controls:" label is smaller than the other fact labels

## Problem

The Controls row is a `.tourFact[data-fact='controls']` whose label is `.tourFactLabel` (`src/ui/screens/tour.ts:73`). The 14 px floor in `src/ui/styles/main/19-tour-stage.css:19-20` is overridden by the more specific rule `#tourStage .tsInfo p.tourFact[data-fact='controls'] .tourFactLabel { font-size: 0.89em }` at `public/assets/css/tour-select.css:365`. The row is `0.8em` (line 364), so the label computes to about 0.71em of the card font, roughly 11 px, while the other labels are at least 14 px.

## Proposed fix

Change line 365 of `public/assets/css/tour-select.css` to `font-size: max(14px, 0.89em)`, keeping layout otherwise. Leave the `max-height: 460px` rule that hides the label (line 354) and `picker-min-text.css` alone.

## Test

Extend `tests/repo/tour-fact-label-min-text-css.test.ts` to read `public/assets/css/tour-select.css` and assert the controls label rule uses `max(14px, ...)`. It fails without the change. Visual check: `tests/e2e/tour-card-portraits.spec.ts` screenshot at 1280x720.
