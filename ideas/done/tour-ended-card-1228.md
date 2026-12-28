---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# World Tour says your last tour ended when no continues were left

## Goal

A player who lost with no continues and left before the summary came back to "A tour is in progress" with a Resume button,
though nothing could be resumed.

## Files

- `src/game/app/tour-cards.ts`
- `src/game/app/tour.dom.test.ts`

## Outcome

- The card now says the last tour ended, and the button reads "See results". A defeat with a continue left is unchanged.
- Test: `src/game/app/tour.dom.test.ts`, which failed before the change. Not seen in a real browser; the card and its layout
  are the same, only the words differ.
