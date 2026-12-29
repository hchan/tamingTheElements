---
status: done
added: 2026-12-29
priority: medium
sim: no
class: bug
---

# Two newcomers play Online on their first evening

Walk the Online part with two pages and empty saves (open, host, join, pick, fight, leave, reload, close, rematch, back to
the menu, then World Tour), by keyboard and by mouse, and fix the real faults a player would hit.

## Outcome

Walked in a real browser with two and three pages against the in-process relay. One fault fixed:

1. Pressing "Show open games" removed the button and drew nothing until the service had answered, which can take seconds.
   The list's card now says "Connecting..." until the list arrives. Test: `src/game/app/online-lobby-link.dom.test.ts`.

Recorded, not changed:

- There is no way for a player to type a game code: "Host a game" opens a public, listed game, and nothing in the screen
  makes a private one. So the code steps of the walk do not exist.
- Focus (left to the focus sweep): on arrival the heading has the focus, so Enter does nothing while "Find an opponent" looks
  chosen. After Ready the focus moves to "Leave". After "Show open games" it goes to "Find an opponent". On the result
  screen Tab reaches the invisible action-bar buttons over the finished arena.
- The other player is not told when you have pressed Ready.

Not covered: chat messages, narrow windows, the live service.
