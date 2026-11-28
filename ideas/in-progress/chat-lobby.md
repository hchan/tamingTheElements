---
status: in-progress
added: 2026-11-27
---

# Chat and lobby polish

Goal: finish the online chat extras after the built basics (ideas/done/online-chat.md). Plans: `.scratch/chat-plan-*.md` (main checkout).

Ranked items:
1. Preset emotes (GG, Nice!, Rematch?, Well played), sent as ordinary chat lines. Buttons wired (chat-emote-row.ts); CSS needed in online-chat.css: .chat-emotes (flex row, gap) and .chat-emote (small button, focus ring).
2. Wordlist moved to a data file (still ROT13).
3. Report-to-log: local ring of peer lines, never sent to the relay.
4. Chat prefs persistence (filter, mute all) in localStorage; per-player mute needs a relay peer token.
5. Lobby (pre-match) chat: large, needs a backend ask; skipped for now.

Status: C1 emotes module built (`src/game/net/ws/chat-emotes.ts` plus test); view buttons not wired yet.

Status update: C4 built: the dock now shows during the pick phase (chatVisibleIn) and only T opens it there (chatKeyOpens), in online-chat.ts; DOM test in online-chat.dom.test.ts.
Status: C6 button model built (`src/game/app/chat-emote-buttons-model.ts` plus test); view buttons not wired yet.
Status: C9 emote styles added (.chat-emotes, .chat-emote in src/ui/styles/online-chat.css); matches the send/mute button look.
