---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A gamepad reads a box that scrolls inside the page, and Begin next chapter keeps the keyboard

## Problem

On a desktop window the About page does not scroll, its text panel does. Up and down scrolled only the window, so the
credits under the contact link could not be shown with a pad.

On an open Objectives page, a save from another tab redrew the page and moved focus from "Begin next chapter" to Back,
so the next press left the page.

## Files

- `src/ui/pad-scroll.ts`, `src/ui/pad-scroll.dom.test.ts`
- `src/ui/screens/objectives.ts`, `src/ui/screens/follow-save.dom.test.ts`

## Outcome

Up and down now scroll such a box before focus leaves it. The button has an id, so the redraw puts focus back on it.
Tests: `src/ui/pad-scroll.dom.test.ts`, `src/ui/screens/follow-save.dom.test.ts` (both failed on the old code; layout is
stubbed in happy-dom). No browser or real pad was tried. Not covered: a long dialog (up and down never scroll one), a
right stick (no screen reads it), and "Continue to the Garrison" still going when another tab changes the chapter 2 page.
