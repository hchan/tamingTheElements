---
status: done
added: 2026-11-27
---

# Unmerged branches: chat emote buttons (wt-chat-*)

Finished branches for chat emotes and chat reporting. No src/core, goldens or shared-file touches (online-chat.css is a chat-only stylesheet, not main.css). Not duplicates, but c8 and c9 are stacked on c6 (they contain its commits), so merge c6 first. Each of c6/c7 carries an extra "Merge main" commit.

- wt-chat-c6 `bd3e8f79` + `f79c0a53`: emote buttons model. Queued.
- wt-chat-c7 `394af53d` + `3c169f20`: chat prefs module (src/game/net/ws). Queued.
- wt-chat-c8 `2fcf3083` (on top of c6): wire emote buttons into the chat dock (online-chat.ts, chat-emote-row.ts). UNQUEUED, needs queueing after c6.
- wt-chat-c9 `66730572` (on top of c8): emote button styles (online-chat.css). Queued, but depends on c8 landing.
- wt-chat-wire1 `efe3f8c8`: reportPeerLines glue (online-chat-report.ts). Queued.

Next step: merge via merge:queue in order c6, c8 (add to queue first), c9, then c7 and wire1. Merging c9 alone would pull c6 and c8 in.

Shipped: branches c6, c8, c9, c7, wire1 merged (emote model, dock buttons, styles, chat prefs module, report glue); ideas/in-progress/chat-lobby.md conflicts resolved by keeping all progress notes.
