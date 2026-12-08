---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
parent: online-lobby
---

# Open-games list opens a socket for every Online screen visit

Goal: lobby-10 connects a second ticketed socket as soon as the Online screen mounts (even when the relay lobby is off, then the list only says it is unavailable). Decide whether to defer the connect until the lobby cap is known (needs a cheap probe) or until the player scrolls to or asks for open games, and measure ticket/session load before the lobby flag goes on.

## Shipped

2026-11-28: no cheap probe exists (the lobby capability is only in WELCOME, which needs a ticketed socket), so the list now connects on demand: the Online screen shows a "Show open games" button (`#lobbyShow`) and opens the list socket only after a click; later restarts in the same visit (Cancel) connect directly. Test: online-quick-live-lobby.dom.test.ts "opens no socket until the player asks". Ticket/session load not measured.
