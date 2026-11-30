---
status: done
added: 2026-11-30
---

# Builder brief: commit the idea:move result

Builders ran `pnpm idea:move <slug> done` and left the rename staged or the `status: done` edit uncommitted, so a merge missed it or tests/repo/ideas-queue.test.ts failed. Document the exact sequence in .claude/agents/wp-implementer.md: git add the idea file (idea:move refuses an untracked file), run idea:move, git add -A the rename and status edit, commit once, confirm `git status --porcelain` is empty. Also: a docs/ideas-only diff need not wait on gate:fast beyond 10 minutes; report that.
