---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Closing the Online chat keeps the keyboard

Outside a fight, closing the Online chat dropped focus to the page, and Escape or pad B on the closed Chat button did nothing.

## Outcome

- Focus stays on the Chat button and the next Escape leaves the screen; in a fight nothing changes. Test: `src/game/app/online-chat-close-focus.dom.test.ts`.
