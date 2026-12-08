---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Builders create worktrees only under .claude/worktrees/ and assert cwd

Problem: on 2026-11-29 two builders wrote into other worktrees or the main checkout. Work: builder brief and launch template require worktrees only under .claude/worktrees/, and the first step asserts `pwd` is inside the builder's own worktree (and not the main checkout) before any edit; ideally a repo test or hook flags edits outside it.
