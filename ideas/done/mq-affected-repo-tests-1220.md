---
status: done
added: 2026-12-20
size: S
priority: high
sim: no
class: process
---

# Merge queue runs only the affected repo tests

Slice 1 of [coordinator-efficiency-1220c](../brainstorm/coordinator-efficiency-1220c.md). The merge queue ran the whole tests/repo project per merge (15-40 min at load ~20; merge-lock SLO breaches of 22 and 32 min on 2026-12-20). It now selects the affected repo tests and falls back to the full project for docs/, ideas/, .claude/, tests/, tsconfig and tests/setup changes; renames list the old path.

Outcome: done; covered by tests/repo/merge-queue-repo-selection-1220c.test.ts.
