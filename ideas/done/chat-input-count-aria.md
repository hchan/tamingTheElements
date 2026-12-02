---
status: done
added: 2026-12-02
---

# Chat input byte counter: link and announce over-limit

sim: no, size S. Files: src/game/app/online-chat-view.ts, online-chat-view.dom.test.ts.

## Problem

The `0/120` byte counter (`#chatCount`) in the online chat dock is not associated with the chat input, and going over 120 bytes is only an `.over` CSS class, so screen reader users get neither the count nor the over-limit state.

## Proposed fix

Give `#chatInput` `aria-describedby="chatCount"` and set `aria-invalid` to "true" while the byte count is over 120, "false" otherwise, in `renderCount`. No visual change.

## Test

Extend the "counts UTF-8 bytes" dom case: assert `aria-describedby` is `chatCount`, and `aria-invalid` is "false" at 120 bytes and "true" at 121 bytes.
