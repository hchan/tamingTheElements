---
status: done
added: 2026-12-13
priority: medium
---

# board-contest-card-settled-teardown

tests/e2e/board-contest-card.spec.ts: each test now ends with `await __TTE__.settled()`, the fixed 450 ms in-page
timeout is replaced by polling sub-frame key taps until the card closes (the scene ignores taps before its 300 ms
minimum), and the first test compares the card shot with a pre-contest shot instead of a size check.
