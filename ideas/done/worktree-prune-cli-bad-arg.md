---
status: done
added: 2026-12-13
priority: low
---

# worktree-prune CLI: bad argument prints a stack

`tools/dev/worktree-prune.ts --bogus` printed a raw Node stack from the uncaught parse error. Now it prints `error: <msg>` plus a one-line usage and exits 2, before any git or rm call. Test: tests/repo/worktree-prune-cli.test.ts.
