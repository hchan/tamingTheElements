---
status: done
priority: medium
added: 2026-12-29
class: bug
sim: no
size: S
---

# Tab leaves the online "Leave the match?" prompt

## Problem

The prompt (opened with the gamepad's pause button) is `aria-modal` but did not hold Tab. Tab or Shift+Tab moved focus to the
page behind it, or out of the page, while the question was still up.

## Outcome

Tab and Shift+Tab now go between Stay and Leave only, and bring lost focus back. Test:
`src/game/app/online-pad-leave.dom.test.ts` (failed before the fix). Not tried in a real browser or with a real gamepad.
