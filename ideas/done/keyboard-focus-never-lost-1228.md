---
status: done
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---
# The keyboard stays put through Online redraws and after a removed button

Stability hunt for keyboard-only players: focus must stay on something useful and visible while a screen changes under it.

## Outcome

- An Online redraw of the same state (queue update, rematch notice) leaves the keyboard where the player put it, and no new
  state takes it out of the display name box. `src/game/app/online-quick-focus.dom.test.ts`
- A chat control that goes dead or a dock that goes away no longer leaves the keyboard on it outside a fight.
  `src/game/app/online-chat-focus.dom.test.ts`
- A failed open-games list hands the keyboard to "Show open games". `src/game/app/online-quick-focus.dom.test.ts`
- Hero details has its heading focused once loaded, and Retry there and in the Garrison no longer drops focus to the page.
  `src/ui/screens/character-details.dom.test.ts` `src/ui/screens/garrison.dom.test.ts`

Tests are happy-dom: no stylesheets are loaded, so "visible" means not hidden, disabled or removed. No browser was run.

## Files

`src/game/app/online-quick-view.ts`
`src/game/app/online-quick.ts`
`src/game/app/online-quick-live.ts`
`src/game/app/online-lobby-link.ts`
`src/game/app/online-chat.ts`
`src/game/app/online-chat-view.ts`
`src/game/app/online-quick-focus.dom.test.ts`
`src/game/app/online-chat-focus.dom.test.ts`
`src/ui/screens/character-details.ts`
`src/ui/screens/character-details.dom.test.ts`
`src/ui/screens/garrison.ts`
`src/ui/screens/garrison.dom.test.ts`
