---
status: done
sim: no
size: S
added: 2026-12-08
---

# fix-no-tmpdir-in-tests

tests/repo/no-tmpdir-in-tests.test.ts is red: coord-worktrees-real-git.test.ts and sha256-file-helper.test.ts call tmpdir(). Use mkdtempSync(join(resolve('.scratch'), ...)) instead.
