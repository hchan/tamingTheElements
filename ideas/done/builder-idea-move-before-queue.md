---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Builder finish order: idea move before commit and queue

Twice on 2026-12-15 builders removed their node_modules symlink before `idea:move`, so the move failed, then amended the commit after `mq-add` had queued the first one; main got the idea in ideas/in-progress/ and needed a follow-up merge. wp-implementer.md now states the finish order and tests/repo/builder-finish-order.test.ts pins it. A second guard (in-progress ideas older than 48 h) was skipped: ahead-200-push-trigger and ui-css-backlog-shrink-2 legitimately sit there and the check would depend on the clock.
