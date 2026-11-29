---
status: idea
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
Status: C5 local report log built (`src/game/net/ws/chat-report.ts` plus test, pure, injected storage); not wired into the view yet.

## Remaining (2026-11-27)
Goal: wire the finished chat modules into the view.
Next step: the chain12 conflict blocks branches wt-chat-c5..c9 (c6 emote model, c7 prefs, c8 dock wiring, c9 styles; c5 only merged main so far). Details of chain12 are only in the coordinator's notes: resolve by merging main into the chain tip and rerunning online-chat.dom.test.ts. Then wire the report button (chat-report.ts) and chat-prefs into online-chat.ts.
Files: src/game/net/ws/online-chat.ts, chat-report.ts, chat prefs module, chat CSS. Size M. Sim-blocked: no. Shared files: none known.
Status: C6 button model built (`src/game/app/chat-emote-buttons-model.ts` plus test); view buttons not wired yet.
Status: C9 emote styles added (.chat-emotes, .chat-emote in src/ui/styles/online-chat.css); matches the send/mute button look.
Status: C7 chat prefs module built (`src/game/net/ws/chat-prefs.ts` plus test, not wired; per-player mute ids need a relay peer token).
Status: wire1 reportPeerLines glue (src/game/app/online-chat-report.ts, pure); report button not yet in the view.

## Shipped (items 1-4, on main as of 2026-11-28)
- Item 1: emote row in the dock (chat-emote-row.ts, chat-emote-buttons-model.ts, styles in online-chat.css).
- Item 2: wordlist data file (chat-words.json, still ROT13).
- Item 3: report button wired into online-chat.ts (chat-report.ts, online-chat-report.ts); local only, never sent to the relay.
- Item 4: chat prefs (filter, mute all) persisted via chat-prefs.ts, wired in online-chat.ts.

## Remaining, blocked by the backend
blocked-by: backend (relay). Still open: item 5 lobby (pre-match) chat, and per-player mute (needs a relay peer token). Nothing else to build client-side until the backend session provides both.

## Progress note (2026-11-28, slice scan)
Scanned for a UI-only slice not blocked on the relay: none left. The display-name control (display-name-control.ts), lobby screen with host element and ping hint (online-lobby-view.ts, lobby-ping.ts), and the pre-match chat dock (lobby-chat-dock.ts) all exist with dom tests. What remains (live lobby chat traffic, per-player mute via a relay peer token, the 12-run live acceptance of lobby-09) needs the backend session, so no code was written.
