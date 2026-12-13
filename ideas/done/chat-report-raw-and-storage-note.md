---
status: done
added: 2026-12-13
priority: medium
---

# Chat report stores raw text and says when it could not save

- `ChatChannel.rawLines()` (unmasked, bidi-stripped) feeds the report; the visible log stays masked while the filter is on.
- `reportPeerLines` returns `empty | nostorage | report`; the button shows "Could not save the report" when storage is missing or `setItem` throws (`tryAppendChatReport` returns whether it persisted), instead of "Nothing to report" or "Reported".
