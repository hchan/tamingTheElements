---
status: done
added: 2026-11-28
---

# Wire chat into the quick-match screen

Goal: call `newMatch(matchId)` on a new match and add a Chat setting (Everyone / Emotes only / Off) that calls `setPrefs`.

What shipped: `online-quick.ts` passes the real match id to `chat.newMatch`, and mounts a Chat select (`online-chat-setting.ts`, existing `settingsOption` class) after the hero picker. Tests: `online-chat-setting.dom.test.ts`, one case in `online-quick-screen.dom.test.ts`. Screenshot owed.
