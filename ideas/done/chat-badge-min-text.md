---
status: done
added: 2026-12-02
sim: no
size: S
---

# Chat unread badge and char count below 14 px

## Problem

`src/ui/styles/online-chat.css:38` sets the unread badge (`.chat-unread`) to `font-size: 0.75rem` and `:96` sets `.chat-count` to `0.75rem`. Both are 12 px, below the repo's 14 px floor for player-facing text. No `max(14px` or `0.875rem` rule covers them. The badge `min-width` is `1.3rem` (`:33`), tight for a 2-digit count at a larger font.

## Proposed fix

In `online-chat.css` only: `font-size: max(14px, 0.75rem)` on both, and widen `.chat-unread` `min-width` (`:33`) so a 2-digit count stays a pill.

## Test

`tests/repo/chat-min-text-css.test.ts` parses `online-chat.css` and asserts the font-size of `.chat-unread` and `.chat-count` resolves to 14 px or more. It fails on the current file (12 px).
