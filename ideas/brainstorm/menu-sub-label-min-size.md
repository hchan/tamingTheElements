---
status: idea
added: 2026-12-02
---
# Main-menu button sub-labels under the 14 px floor

sim: no
size: S

## Problem

The one-line sub-labels under each main-menu button (World Tour, Versus, Online, and the smaller Settings and Help) are drawn by `.mainMenuList li button::after` at `font-size: 0.72em` (`src/ui/styles/main/03-main-menu.css:64`) and the featured button at `0.7em` (`:69`). Settings and Help sit in a `0.9em` button (`:80-83`), so theirs shrink further. At a 16 px base that is about 11 px, below the repo's 14 px floor for player-facing text. No `max(14px` rule covers them (`picker-min-text.css` and `team-stack.css` cover other screens only).

## Proposed fix

In `03-main-menu.css` change both declarations to `max(14px, 0.72em)` and `max(14px, 0.7em)`, the same pattern as `team-stack.css:21`. Buttons already have `min-height: 44px` and a flex column, so they grow at most a few px; the landscape short-height rule (`:84-88`) still hides the sub-label.

## Test

`tests/repo/menu-sub-label-min-text-css.test.ts` reads the CSS and asserts every `font-size` in a `.mainMenuList li button...::after` rule uses `max(14px, ...)`. It fails on the current 0.72em and 0.7em. Visual check: main-menu screenshot at 1280x720.
