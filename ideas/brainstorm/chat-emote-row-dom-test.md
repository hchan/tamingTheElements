---
status: idea
added: 2026-11-29
sim: no
size: S
---

# DOM test for the chat emote row (appended to existing file)

`src/game/app/chat-emote-row.ts` has no DOM test. Add `chat-emote-row.dom.test.ts`: group role and "Quick chat" label, one "Say <text>" button per `chatEmoteButtons()`, click calls onPick(text), setEnabled(false) disables all. No production changes.
