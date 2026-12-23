---
status: in-progress
added: 2026-12-22
priority: medium
size: S
sim: no
class: chore
---
# Triage the failed-not-retried merge-queue rows

`coord:show` ends with "unqueued branches: N (failed not retried: M ...)" and nobody can act on M rows. Classify each failed row (in-main, superseded, rebuild, conflict, other), print counts on that line, and add `coord:show --failed` listing one branch per line. Read-only.
