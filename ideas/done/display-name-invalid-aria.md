---
status: done
added: 2026-12-02
---
# Display name field: aria-invalid and aria-describedby

## Problem
In `src/game/app/display-name-control.ts` a rejected name only writes text into the `role="status"` span. The `#displayName` input is not marked invalid and is not linked to the message, so assistive tech does not tie the error to the field.

## Proposed fix
Give the status span an id, set `aria-describedby` on `#displayName` to it, set `aria-invalid="true"` on rejection and remove it on a valid save. Message texts unchanged.

## Test
In `display-name-control.dom.test.ts`: the rude-name case asserts `aria-invalid="true"` and the describedby id; a valid edit after a rejection asserts the attribute is cleared.
