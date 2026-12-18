---
status: idea
added: 2026-12-17
priority: low
---

# mq-add: handle a stale-base branch

Goal: mq-add.sh detects a stale-base branch (rc=8 would follow) and merges main into the branch worktree first, or refuses with a clear message.
Why: builders cut from an old base hit rc=8 at merge time instead of at enqueue time.
Acceptance: a test with a stale-base fixture branch shows the auto-merge or the refusal text.
