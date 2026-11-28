---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Wire the chat report button and prefs into online-chat.ts

Goal: finish chat-lobby.md items 3 and 4 in the view: report button (chat-report.ts) and prefs (chat-prefs). Test: online-chat.dom.test.ts.

Shipped: report button and chat prefs (on/off, emotes only) wired into online-chat.ts; online-quick still needs to call setPrefs from a settings control and newMatch(matchId).
