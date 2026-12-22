---
status: done
added: 2026-12-21
priority: medium
size: S
sim: no
class: process
---

# Disk guard: list worktrees whose git cherry against main is empty

Of 83 unqueued branches checked on 2026-12-21, 22 were already merged equivalently (empty git cherry) but their worktrees stayed. Add a report-only line to coord:show (count plus names) for clean, idle worktrees whose branch has no commits missing from main by patch-id; removal stays in disk-guard rules. Test: fixture repo with one cherry-empty and one real branch.

## Outcome

Shipped tools/ci/cherry-empty-worktrees.ts plus one report-only line in coord:show (count and names; clean, idle by progress.log mtime over 2 h, empty git cherry). Test: tests/repo/cherry-empty-worktrees.test.ts. Real repo count on 2026-12-21: 115.
