---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# An action bar button left its key stuck after a browser menu or hidden tab

A key held while a native context menu opened (or the tab was hidden with no blur) sends no key-up. The fight dropped it, but
`touch-controls` still counted it as held on the keyboard, so the next click of the button for that key sent a key-down and no
key-up: the action stayed held.

## Outcome

`touch-controls` now forgets the keys and releases its buttons on `contextmenu` (not cancelled) and `visibilitychange`, as it
did on `blur`. Test: `src/game/app/held-keys-lost-keyup.dom.test.ts`.
