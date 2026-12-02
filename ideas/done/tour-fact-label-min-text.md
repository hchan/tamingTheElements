---
status: done
added: 2026-12-02
sim: no
size: S
---

# World Tour stage fact label is too small and faint

## Problem

`#tourStage .tourFactLabel` (`src/ui/styles/main/19-tour-stage.css:19-25`, rendered by `src/ui/screens/tour.ts:73`) is `font-size: 0.62em` inside a `1.15em` fact row (`19-tour-stage.css:14`), so about 11 px on desktop (about 8.6 px in the short-landscape rule at line 38), uppercase, at `opacity: 0.8`. The repo floor for desktop picker text is 14 px (`src/ui/styles/picker-min-text.css`, pinned by `tests/repo/picker-min-text-css.test.ts`), and this label is not covered.

## Proposed fix

Use `font-size: max(14px, 0.62em)` and `opacity: 0.9` on `.tourFactLabel` in `19-tour-stage.css`. Layout (flex column label over value) stays. Do not touch `picker-min-text.css`.

## Test

New `tests/repo/tour-fact-label-min-text-css.test.ts` reads `19-tour-stage.css` and asserts the `.tourFactLabel` rule has `max(14px, ...)` and opacity of at least 0.9.
