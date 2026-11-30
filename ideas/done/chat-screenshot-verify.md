---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Real-game screenshot of chat in a match

Goal: Playwright screenshot of the chat dock and emotes in a live match on current main, attached to ideas/done. Verifies the chat that is merged but not yet deployed.

Shipped: real-game 1280x720 headless shots of the chat dock, emote row and chat lines in a live online match (temporary copy of the online-result chat spec without the stale layout assertion; e2e ran on: PC job 20261128-212205-short-88a966, short lane, exit 0). Saved under docs/art/chat-verify/: match-before.png, match-after.png, result-screen.png. The dock, 4 emote buttons, log, Mute and Report render cleanly. Found and fixed a visual defect: in a quick match the lobby intro line and the Chat setting row showed above the arena and under the menu icon, pushing the arena down about 110 px (the cause of the known-red online-result "arena starts at the top" check); src/ui/styles/main/22-online-live.css now hides them while onlineLive. Open: the result screen keeps the arena canvas below the Play again/Back controls (cut off at 720 px); online-result known-red rows may be removable after a full rerun.
