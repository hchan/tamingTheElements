---
status: done
added: 2026-12-02
---
# Test `changedFiles` in tools/ci/check-pc.ts

## Problem
`changedFiles(base)` (tools/ci/check-pc.ts) decides which files the builder check on the PC lints and runs `vitest related` for. It shells out to `git diff --no-renames --name-only <base>` plus `git ls-files --others --exclude-standard`. No test calls it (tests/repo/check-pc.test.ts covers buildCheckCommand, firstFailure, parseBase and runCheckPc with a stubbed `changed`). A file it misses means the gate skips that file's tests: a silent red.

## Proposed fix
Add tests/repo/check-pc-changed-files.test.ts. It builds a throwaway repo under the worktree `.scratch/` and runs `changedFiles` there in a tsx subprocess (the function uses the process cwd), never touching the real repo or the PC.

## Test
Cases: added (staged and untracked), modified, deleted, renamed (old and new path), a path with spaces, no changes, committed-since-base plus uncommitted, a base ref other than main, gitignored files. A non-ASCII path is pinned with `it.fails` (KNOWN-BUG:check-pc-quotepath) if git's default core.quotePath returns it quoted. Mutation: drop `--no-renames` or the untracked list; a case must fail.
