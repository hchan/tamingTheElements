---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# A held Enter opened the chat in a fight and left it again

With Enter unbound from the fight it opens the chat. Held until the key repeated, the repeat hit the empty box, which
reads Enter as "leave": focus left the box and the letters typed next went to the fighter.

## Outcome

A repeated Enter no longer leaves the chat box; a fresh press on the empty box still does. Test:
`src/game/app/online-chat-held-enter-1230.dom.test.ts`.
