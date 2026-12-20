---
priority: medium
---
# check-builder links node_modules into a bare worktree

`check-builder.ts` run in a worktree without `node_modules` dies with `Command "tsx" not found` and exit 254, so a coordinator gate fails silently. Fix: when `node_modules` is missing, symlink the main checkout's (as builders already do by hand), or refuse with a clear message. Failing-first test in tests/repo/check-builder.test.ts.
files: tools/ci/check-builder.ts, tests/repo/check-builder.test.ts
