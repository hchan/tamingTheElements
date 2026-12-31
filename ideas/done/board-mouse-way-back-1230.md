---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A mouse has a way off the Board

## Goal

The Board is worked by keyboard or gamepad and its only button was full screen: with a mouse there was no way back, from the
game or from its end card.

## Acceptance

A Back to menu link on the Board, hidden while a contest's fight is on.

## Files

- `src/game/app/board-open.ts`
- `src/game/scenes/board-fight-runner.ts`

## Outcome

The Board shows a Back to menu link at the bottom right, hidden from the start of a contest until its result. Test:
`src/game/app/board-back.dom.test.ts` (both cases fail on the old code). Moving pieces still needs keys or a pad. Not run in a
browser.
