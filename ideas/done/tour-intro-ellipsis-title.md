---
status: done
sim: no
size: S
added: 2026-12-02
---
# World Tour intro line is ellipsis-clipped with no title

## Problem
The 95-character World Tour intro (`TOUR_INTRO`, `src/ui/screens/tour.ts:232`) is rendered in `p.tourIntro` (`src/ui/screens/tour.ts:253`), which is `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` (`src/ui/styles/tour-pick.css:2-8`). At roughly 700 px of text, any narrower menu column clips it, and nothing (no `title`, no `aria-label`) lets a desktop player read the cut text.

## Proposed fix
Set `intro.title = TOUR_INTRO` at `src/ui/screens/tour.ts:253` so hover shows the full line. No wording change; no mode words.

## Test
In `src/ui/screens/tour.dom.test.ts` (describe 'MENU-D Play intro', near line 353) assert `p.tourIntro` has `title` equal to `TOUR_INTRO`. It fails without the fix.
