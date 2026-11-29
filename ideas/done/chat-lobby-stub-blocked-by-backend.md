---
status: done
added: 2026-11-29
---

# Shrink chat-lobby.md to a blocked-by-backend stub

Files: ideas/brainstorm/chat-lobby.md
Sim: no
Size: S

Planner finding (2026-11-29): items 1-4 (emote row, wordlist, report, prefs) and the pre-match dock are on main. Item 5 (pre-match chat) and per-player mute need the relay (CHAT 0x70 is match-scoped; no peer token). Rewrite the idea as a short stub marked `blocked-by: backend`, drop the stale chain12 notes. Optional: a dom test in src/game/app/lobby-chat-dock.dom.test.ts pinning that the dock sends no CHAT frame (check it is not already pinned).

Progress 2026-11-29: done. chat-lobby.md is now a short blocked-by: backend stub; added a dom test pinning that the dock sends no chat frame before a match.
