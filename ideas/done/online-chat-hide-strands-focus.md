---
status: done
added: 2026-12-13
priority: medium
---
# Chat view hide() strands focus

`createChatView().hide()` hid the dock without blurring a focused element inside it (match end left focus on a hidden input). Fixed with a shared `blurIfInDock` helper used by `setOpen(false)` and `hide()`; dom test added.
