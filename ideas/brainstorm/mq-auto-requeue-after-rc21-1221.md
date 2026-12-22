---
status: idea
added: 2026-12-21
priority: medium
class: process
---

# Merge queue: handle rc=21 cross-red revert without manual requeue

After an rc=21 cross-red revert the row needs a manual fix and requeue. Detect fixable doc-table reds (for example docs pins citing a changed number) and requeue automatically, or file a brief for the builder with the failing test names.
