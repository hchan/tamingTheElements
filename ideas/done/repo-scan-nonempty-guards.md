---
status: done
added: 2026-12-15
priority: medium
---

# Non-empty asserts for repo scan tests

Repo tests that list files via `git ls-files` could pass silently on an empty scan. Added `expect(files.length).toBeGreaterThan(0)` to no-conflict-markers, no-focused-tests, no-stray-backup-files, button-type, no-todo-in-src and no-dom-imports-in-tests (tests/repo). Sanity: a glob on a nonexistent extension makes no-conflict-markers fail.
