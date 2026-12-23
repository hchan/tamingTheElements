---
status: done
added: 2026-12-20
size: S
priority: medium
sim: no
class: process
---

# mq-add --front for owner-priority rows

The coordinator rewrites ~/claudetmp/mq.queue by hand (head -1, moved rows, rest) to put owner-priority rows next. Add an mq-add --front flag that inserts the row as row 2 (never row 1, which is in progress) with the same atomic write and line-count check. Test: a tests/repo case on a temp queue file; fails today.

## Outcome

`mq-add.sh --front [--fix]` inserts the row as row 2 (append on an empty or one-row queue) through `queueFrontFile` (temp file + rename) and fails if the line count does not grow by exactly 1. Test: `tests/repo/mq-add-subject.test.ts` (the two `--front` cases; they failed before the change with "--front is 0 commits ahead of main").
