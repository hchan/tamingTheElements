---
status: done
added: 2026-12-01
---

# Drop unused exports in src/game/net/ws chat files

## Problem

Ten names in the chat files are exported but have zero uses outside their own file in src, tests and tools: ChatSender, CHAT_LOG_MAX, ChatFailure, ChatSendResult, ChatRefusal (chat-channel.ts), ChatEmote (chat-emotes.ts), CHAT_REPORT_MAX_REASON, CHAT_REPORT_MAX_LINE_CHARS, BuildChatReportInput (chat-report.ts), ChatFrame (chat-wire.ts).

## Proposed fix

Drop `export` on those declarations; no code deleted, no runtime or wire change.

## Test

`pnpm typecheck` and eslint of the four files pass; `pnpm gate:fast` exits 0.
