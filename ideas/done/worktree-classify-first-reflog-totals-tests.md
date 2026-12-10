---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Test firstReflogEntryMs and totalsByClass

Both are exported from tools/dev/worktree-classify.ts and used by worktree-prune.ts but never named in a test. Add tests in a new tests/repo/worktree-classify-helpers.test.ts.
