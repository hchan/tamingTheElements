---
status: done
added: 2026-12-21
priority: medium
class: process
---

# Merge queue: handle rc=21 cross-red revert without manual requeue

After an rc=21 cross-red revert the row needs a manual fix and requeue. Detect fixable doc-table reds (for example docs pins citing a changed number) and requeue automatically, or file a brief for the builder with the failing test names.

## Outcome

Slice done: the runner prints `mq-hint:` lines after an rc=21 (tools/ci/mq-rc21-hints.ts) for a missing `added:` date and a stale `ideas/in-progress/<slug>.md` citation in tests/e2e. Test: tests/repo/mq-rc21-hints.test.ts. Auto-fix and requeue is the follow-up ideas/brainstorm/mq-auto-requeue-after-rc21-fix-1221.md.
