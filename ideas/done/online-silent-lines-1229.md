---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A screen reader hears my own open game and a list that cannot be reached

## Goal

The lines about my open game and "Open games unavailable" must be spoken.

## Files

- `src/game/app/online-lobby-view.ts`
- `src/game/app/online-quick-live.ts`
- `src/game/app/online-quick-double-press.dom.test.ts`

## Acceptance

A test that fails without the change passes with it.

## Outcome

"Opening your game...", "Your game is open" and "Someone is joining your game..." are a status line; "Open games unavailable"
is an alert. Test: `src/game/app/online-quick-double-press.dom.test.ts`. Not checked with a real screen reader.
