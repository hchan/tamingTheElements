---
status: done
added: 2026-12-08
---

# Drop idea-bodies duplicate test

Goal: remove `tests/repo/idea-bodies.test.ts`. It only checks `ideas/done` for a bare `TODO` line; `tests/repo/ideas-no-todo-body.test.ts` already scans every ideas folder for the same condition.

Files: `tests/repo/idea-bodies.test.ts` (deleted). No other file references it.
