---
status: done
added: 2026-11-27
priority: medium
---

# Chat and lobby polish (blocked-by: backend)

blocked-by: backend (relay)

Shipped on main (ideas/done/online-chat.md plus follow-ups): emote row, wordlist data file (ROT13), local report log (never sent to the relay), chat prefs (filter, mute all), and the pre-match dock during the pick phase (lobby-chat-dock.ts, dom-tested; it sends no chat frame before a match exists).

Still open, both need the relay:
1. Lobby (pre-match) chat: CHAT 0x70 is match-scoped, so there is no channel before a match.
2. Per-player mute: needs a relay peer token.

Nothing else to build client-side. Revisit when the backend session provides both; acceptance then is the 12-run live pass (lobby-09).

## Progress (2026-11-29, re-audit on main 047c85db3)

Verified, no client slice left: display-name control (display-name-control.ts plus dom test), chat model and view (online-chat-model.ts, online-chat-view.ts, dom tests), pre-match dock (lobby-chat-dock.ts), emotes, report log and prefs are all on main with tests. A client lobby chat transport now would need a wire format the relay has not agreed, so it is not built.

Server work needed (evidence, no URLs or hosts):
- A channel before a match exists: CHAT 0x70 carries a relay-assigned matchId (1..255, never 0) and a line outside a match is a silent `stale` drop; the relay never fans out. Needs a backend decision on matchId or channel id for room chat (ideas/done/chat-lobby-02-backend-ask.md questions 1 to 6; reply still pending).
- Per-player mute: needs a stable relay peer token in ROOM_PEER or MATCH_START; today the client only knows "the peer".

Status stays `idea`, blocked-by: backend. Acceptance on reply: the 12-run live pass (lobby-09).

## Remaining (swept 2026-12-08)

Client side is complete on main (see above). Left, both blocked on the backend (relay) reply: (1) a pre-match chat channel, (2) a stable relay peer token for per-player mute. Then the 12-run live pass (lobby-09).

Done 2026-12-12: merged into lobby-09-live-smoke (the remaining items are live-relay or backend only).
