---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Help jumps show where the keyboard landed, and the Settings scroll box is a clear Tab stop

## Goal

Two keyboard faults from `firefox-safari-menus-1229`: a Help "Jump to" button moves focus to a section heading with no
visible ring, and Firefox makes the scrolling Settings form an unexplained Tab stop. Keep keyboard scrolling.

## Files

- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-sections.dom.test.ts`

## Outcome

Measured once on the PC in Chromium and Firefox at 1280x720 (and 900x600 for Settings).

- Help: not reproduced. After a keyboard press on a Jump to button the heading has the 3 px focus ring in both engines
  (computed style; no picture looked at). After a mouse click there is no ring in either, as the base stylesheet intends.
  No change.
- Settings: Firefox stops on the scrolling form (ring drawn, no name); Chromium does not. The stop is kept, because arrows
  and Page keys scroll the form from it, and it is now named "Settings options". Test:
  `src/ui/screens/settings-sections.dom.test.ts`.
