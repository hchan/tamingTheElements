---
status: idea
added: 2026-12-20
size: S
priority: medium
sim: no
class: process
---

# mq-add --front for owner-priority rows

The coordinator rewrites ~/claudetmp/mq.queue by hand (head -1, moved rows, rest) to put owner-priority rows next. Add an mq-add --front flag that inserts the row as row 2 (never row 1, which is in progress) with the same atomic write and line-count check. Test: a tests/repo case on a temp queue file; fails today.
