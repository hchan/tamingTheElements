---
status: idea
added: 2026-12-02
---

# Online screen sub-label minimum text size

sim: no. size: S.

## Problem

`src/ui/styles/online-screen.css:19-21`: `#menu .onlineScreen button.onlineBig::after` (the `data-sub` line under the big Online buttons) uses `font-size: 0.72em`, about 11-12 px, below the repo's 14 px floor for player-facing text. The main-menu sub-labels already got `max(14px, 0.72em)`.

## Proposed fix

In `src/ui/styles/online-screen.css` only, change line 21 to `font-size: max(14px, 0.72em);`. The other `font-size` rules in the file (line 178 heading `1.4em`, line 195 status `0.9em`, phone landscape only) are heading or large-parent-relative text and are not touched.

## Test

`tests/repo/online-screen-min-text-css.test.ts` reads the CSS and asserts the `::after` rule's `font-size` is `max(14px, ...)`; it fails before the fix.
