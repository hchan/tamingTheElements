---
status: done
added: 2026-11-30
---

# mq-add writes a merged or empty status file

Problem: mq-add skips a branch 0 commits ahead of main without a durable record, so the coordinator cannot tell merged from empty.

Acceptance:
- mq-add writes a status file stating `merged` or `empty` (with shas) for such a branch.
- Test for both outcomes.
