---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The confirm dialog and the online leave prompt follow Display Size

## Problem

Settings, Display, Size did not change the confirm dialog (overwrite or new save) or the online "Leave the match?" prompt. Both
are mounted on `document.body`, outside `#app`, so they kept the browser's 16px text while the menus and the pause dialog grew
or shrank.

## Files

- `src/ui/styles/in-page-dialog.css`
- `src/ui/styles/online-leave.css`
- `tests/repo/dialog-size-css.test.ts`

## Outcome

Both take the menus' font size; the leave prompt widens with its text and scrolls in a short window. Test:
`tests/repo/dialog-size-css.test.ts` (failed before the fix). Checked in the real game at 1024x768, Smallest and Largest (PC run): both dialogs change
size and fit. Screenshot: `docs/qa/leave-prompt-size-largest-1230.png`.
