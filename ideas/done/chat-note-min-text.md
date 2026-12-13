---
status: done
sim: no
size: S
added: 2026-12-02
---
# Chat note text floor

## Problem
`.chat-note` in `src/ui/styles/online-chat.css:98` is `font-size: 0.8rem` (12.8 px), below the repo's 14 px floor for player-facing text. Its `min-height: 1.1rem` (17.6 px) is the same line. The sibling `.chat-count` (line 96) and `.chat-unread` already use `max(14px, ...)`.

## Proposed fix
In `src/ui/styles/online-chat.css:98` set `font-size: max(14px, 0.8rem)` and `min-height: max(1.3rem, 20px)` so one 14 px line fits without the layout jumping when the note appears.

## Test
Extend `tests/repo/chat-min-text-css.test.ts` (the `describe` at line 26) with a `.chat-note` assertion that `minPx(fontSize('.chat-note')) >= 14`. It fails on the current CSS (12.8 px).
