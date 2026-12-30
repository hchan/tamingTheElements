---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A double-click or second press on Online no longer undoes the first

## Goal

On the Online screen the button that replaces the pressed one must not take the second half of a double-click, or a second
Enter or pad press.

## Files

- `src/game/app/settle-presses.ts`
- `src/game/app/online-quick-view.ts`
- `src/game/app/online-lobby-view.ts`
- `src/game/app/online-quick-double-press.dom.test.ts`

## Acceptance

A test that fails without the change passes with it.

## Outcome

Cancel no longer takes the second press of Find an opponent, nor Find that of Cancel, Cancel my game that of Host a game, or
the reverse. A button that newly leads (Play again as a fight ends too) rests for half a second against keys and pad. Test:
`src/game/app/online-quick-double-press.dom.test.ts`. Not checked in a real browser (the double-click guard relies on the
browser counting the second click as `detail` 2 after the button under the pointer changed).
