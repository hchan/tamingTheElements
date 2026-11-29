---
status: idea
added: 2026-11-27
---

# Chat and lobby polish (blocked-by: backend)

blocked-by: backend (relay)

Shipped on main (ideas/done/online-chat.md plus follow-ups): emote row, wordlist data file (ROT13), local report log (never sent to the relay), chat prefs (filter, mute all), and the pre-match dock during the pick phase (lobby-chat-dock.ts, dom-tested; it sends no chat frame before a match exists).

Still open, both need the relay:
1. Lobby (pre-match) chat: CHAT 0x70 is match-scoped, so there is no channel before a match.
2. Per-player mute: needs a relay peer token.

Nothing else to build client-side. Revisit when the backend session provides both; acceptance then is the 12-run live pass (lobby-09).
