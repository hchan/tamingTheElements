---
status: done
priority: medium
added: 2026-12-08
---

# red-notices test: stub the worktree scan

Goal: tests/repo/red-notices.test.ts timed out under load because showCoord scanned all linked worktrees (139 s solo with 219); inject the unfinished stub.
