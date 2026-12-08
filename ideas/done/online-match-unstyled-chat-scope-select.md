---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
parent: online-result-arena-top-offset
---

# Unstyled "Chat Everyone" select and intro line above the arena in an online match

Seen in the chat-screenshot-verify full-page shots: in an online match the quick-play intro overlapped the menu icon and an unstyled serif
"Chat" select sat under it, pushing the arena down (the recorded arena-top-offset red).

Done: `src/ui/styles/online-screen.css` styles `#quickChatSetting` as the dark picker card, and hides the heading, intro and chat setting under
`.onlineLive`. Pre-match shot: `.scratch/chat-select/prematch.png`. `tests/e2e/online-result.spec.ts` passed 8 of 8 on the PC short lane
(job 20261128-203900-short-0d4e4c). Whether this CSS or an earlier main change cleared the 142 px offset was not isolated (no run without the fix).
