---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A gamepad alone can read the whole of a long page

## Problem

Up and down only moved between controls. Help > Guide has one control, Back, at its very end, so a press jumped from the
first screenful to the last and everything between could not be reached with a pad. Keyboard and mouse players can scroll.

## Files

- `src/ui/pad-nav.ts`
- `src/ui/pad-nav-long-page.dom.test.ts`

## Outcome

Where the next control is screens away (or only round the other end), up and down now scroll the page by 0.6 of the window
and keep the focus. LB and RB still step between controls. Test: `src/ui/pad-nav-long-page.dom.test.ts` (layout is stubbed
in happy-dom). No browser or real pad was tried. Not covered: a panel that scrolls by itself inside a page.
