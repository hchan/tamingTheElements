---
status: done
added: 2026-12-29
priority: medium
class: bug
Sim: no
---

# Open games list while the link is down

## Outcome

The list ignored `reconnecting`: with the socket down it still offered Join and Host and said "Your game is open". A Join
pressed then was lost, or after 15 s read "That game is gone". It now says "Connecting...", hides the rows, Host and the
"open" line until the link is back, keeps Cancel, and keeps the keys on the panel.
Test: `src/game/app/online-lobby-drop.dom.test.ts`
