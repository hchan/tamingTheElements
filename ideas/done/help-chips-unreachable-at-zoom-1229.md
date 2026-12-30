---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: visual
---

# Help "Jump to" chips stay reachable with a mouse at 150 and 200 percent browser zoom

## Goal

In a window 500 px high or less (853x480 is 150% zoom of 1280x720) the chips were one sideways row with a hidden scrollbar, so a
mouse wheel could not reach the chips off the right edge. That layout was written for short phones.

## Files

- `src/ui/styles/help.css`
- `tests/repo/help-jump-chips-css.test.ts`

## Outcome

With a mouse (`pointer: fine`) the row wraps and the scroll chevron is gone. Test: `tests/repo/help-jump-chips-css.test.ts`
(failed before the fix). A temporary browser spec (since removed) on the PC found no chip past either edge at 853x480 and
640x360. Screenshot at 853x480: `docs/qa/help-chips-wrap-1229.png`.
