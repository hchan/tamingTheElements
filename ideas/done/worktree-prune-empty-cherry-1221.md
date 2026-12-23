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

Shipped tools/ci/cherry-empty-worktrees.ts as its own command `corepack pnpm exec tsx tools/ci/cherry-empty-worktrees.ts` (count on line 1, one branch per line; clean, idle by progress.log mtime over 2 h, tip an ancestor of main or empty git cherry). Not in coord:show (too slow per tick). Test: tests/repo/cherry-empty-worktrees.test.ts.
