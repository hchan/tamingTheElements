---
status: done
added: 2026-12-01
---

# Chat Report button accessible name

## Problem

The online chat `#chatReport` button (src/game/app/online-chat.ts, `mountReportButton`) shows only the word "Report". A screen reader user hears "Report" with no hint that it files the opponent's chat lines, and the outcome ("Reported" / "Nothing to report") appears in the `#chatNote` live region without any link to the button.

## Proposed fix

Give the button `aria-label="Report opponent chat"` and `aria-describedby="chatNote"` (the note element already has that id, set in online-chat-view.ts, which is not touched). Visible text stays "Report".

## Test

In src/game/app/online-chat.dom.test.ts, assert the button's text is "Report", its `aria-label` is "Report opponent chat", its `aria-describedby` is "chatNote", and `#chatNote` exists. The assertion fails before the source edit.
