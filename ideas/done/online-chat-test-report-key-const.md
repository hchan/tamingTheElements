---
status: done
sim: no
size: S
added: 2026-12-08
---

# online-chat dom test: use CHAT_REPORT_KEY

## Problem

src/game/app/online-chat.dom.test.ts repeats the 'tte.chatReports' literal (about lines 268 and 290) although `CHAT_REPORT_KEY` is exported from src/game/net/ws/chat-report.ts.

## Fix

Import `CHAT_REPORT_KEY` and use it in both places. Acceptance: literal gone; the dom test passes.
